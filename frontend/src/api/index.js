import axios from 'axios';
import { isTokenExpired } from '../utils/auth';

const API_BASE_URL = '/api';

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  withCredentials: true
});

let isRefreshing = false;
let failedQueue = [];

function redirectToLogin() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');

  const base = import.meta.env.BASE_URL || '/';
  const loginPath = `${base.replace(/\/$/, '')}/login`;
  if (window.location.pathname !== loginPath) {
    window.location.href = loginPath;
  }
}

export function isAuthError(error) {
  return !!error?.isAuthError || error?.message === 'AUTH_EXPIRED' || (
    error?.response && (
      error.response.status === 401 ||
      (error.response.status === 403 && error.response.data?.code === 'TOKEN_INVALID')
    )
  );
}

function processQueue(error, token = null) {
  failedQueue.forEach(prom => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
}

axiosInstance.interceptors.request.use(
  config => {
    const token = localStorage.getItem('token');
    if (token) {
      if (isTokenExpired(token)) {
        const error = new Error('AUTH_EXPIRED');
        error.isAuthError = true;
        redirectToLogin();
        return Promise.reject(error);
      }
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  error => {
    return Promise.reject(error);
  }
);

axiosInstance.interceptors.response.use(
  response => response,
  async error => {
    const originalRequest = error.config;
    const requestUrl = originalRequest?.url || '';
    
    if (error.response && error.response.status === 401 && error.response.data?.code === 'TOKEN_EXPIRED' && originalRequest && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then(token => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return axiosInstance(originalRequest);
        }).catch(err => {
          return Promise.reject(err);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const response = await axiosInstance.post('/auth/refresh');
        const newToken = response.data.token;
        localStorage.setItem('token', newToken);
        axiosInstance.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        processQueue(null, newToken);
        return axiosInstance(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        refreshError.isAuthError = true;
        redirectToLogin();
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    const isAuthRequest = requestUrl.includes('/auth/login') || requestUrl.includes('/auth/refresh');
    const authInvalid = error.response && (
      (error.response.status === 401 && !isAuthRequest) ||
      (error.response.status === 403 && error.response.data?.code === 'TOKEN_INVALID')
    );

    if (authInvalid) {
      error.isAuthError = true;
      redirectToLogin();
    }

    return Promise.reject(error);
  }
);

export const authAPI = {
  login: (data) => axiosInstance.post('/auth/login', data),
  logout: () => axiosInstance.post('/auth/logout'),
  profile: () => axiosInstance.get('/auth/profile'),
  refresh: () => axiosInstance.post('/auth/refresh'),
  changePassword: (data) => axiosInstance.put('/auth/change-password', data)
};

export const userAPI = {
  getAll: () => axiosInstance.get('/users'),
  create: (data) => axiosInstance.post('/users', data),
  update: (id, data) => axiosInstance.put(`/users/${id}`, data),
  delete: (id) => axiosInstance.delete(`/users/${id}`),
  resetPassword: (id, data) => axiosInstance.put(`/users/${id}/password`, data)
};

export const projectAPI = {
  getAll: () => axiosInstance.get('/projects'),
  create: (data) => axiosInstance.post('/projects', data),
  update: (id, data) => axiosInstance.put(`/projects/${id}`, data),
  delete: (id) => axiosInstance.delete(`/projects/${id}`)
};

export const reportAPI = {
  getMy: () => axiosInstance.get('/reports/my'),
  getById: (id) => axiosInstance.get(`/reports/${id}`),
  create: (data) => axiosInstance.post('/reports', data),
  update: (id, data) => axiosInstance.put(`/reports/${id}`, data),
  submit: (id) => axiosInstance.post(`/reports/${id}/submit`),
  delete: (id) => axiosInstance.delete(`/reports/${id}`)
};

export const summaryAPI = {
  get: (params) => axiosInstance.get('/summary', { params }),
  save: (data) => axiosInstance.post('/summary/save', data),
  reset: (data) => axiosInstance.post('/summary/reset', data)
};

export const aiAPI = {
  polish: (data) => axiosInstance.post('/ai/polish', data),
  polishStream: (data, onChunk) => {
    return new Promise((resolve, reject) => {
      const token = localStorage.getItem('token');
      const abortController = new AbortController();
      const timeoutId = setTimeout(() => abortController.abort(new Error('请求超时')), 120000);
      fetch(API_BASE_URL + '/ai/polish-stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
          ...(token ? { 'Authorization': 'Bearer ' + token } : {})
        },
        body: JSON.stringify(data),
        signal: abortController.signal
      }).then(async (resp) => {
        if (!resp.ok) {
          const errText = await resp.text();
          reject(new Error('HTTP ' + resp.status + ': ' + errText));
          return;
        }
        const reader = resp.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';
        let finalResult = null;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split('\n\n');
          buffer = events.pop() || '';
          for (const evt of events) {
            if (!evt.trim()) continue;
            const lines = evt.split('\n');
            for (const line of lines) {
              if (!line.startsWith('data:')) continue;
              const payload = line.slice(5).trim();
              if (!payload) continue;
              try {
                const obj = JSON.parse(payload);
                if (obj.type === 'chunk' && typeof onChunk === 'function') {
                  onChunk(obj.text, null);
                } else if (obj.type === 'done') {
                  finalResult = obj.result;
                } else if (obj.type === 'error') {
                  clearTimeout(timeoutId);
                  reject(new Error(obj.message || 'AI 润色失败'));
                  return;
                }
              } catch (e) {}
            }
          }
        }
        clearTimeout(timeoutId);
        if (finalResult) {
          resolve({ data: { result: finalResult } });
        } else {
          reject(new Error('AI 未返回有效结果'));
        }
      }).catch((err) => {
        clearTimeout(timeoutId);
        if (err && (err.name === 'AbortError' || (err.message && err.message.indexOf('aborted') > -1))) {
          reject(new Error('请求超时，请重试'));
        } else {
          reject(err);
        }
      });
    });
  },
  standardize: (data) => axiosInstance.post('/ai/standardize', data),
  check: (data) => axiosInstance.post('/ai/check', data),
  collapse: (data) => axiosInstance.post('/ai/collapse', data),
  deai: (data) => axiosInstance.post('/ai/deai', data)
};

export const exportAPI = {
  word: (params) => axiosInstance.get('/export/word', { params, responseType: 'blob' }),
  pdf: (params) => axiosInstance.get('/export/pdf', { params, responseType: 'blob' })
};

export const statsAPI = {
  overview: (params) => axiosInstance.get('/stats/overview', { params }),
  projects: (params) => axiosInstance.get('/stats/projects', { params }),
  persons: (params) => axiosInstance.get('/stats/persons', { params }),
  trend: () => axiosInstance.get('/stats/trend')
};

export default axiosInstance;
