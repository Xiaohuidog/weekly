import axios from 'axios';

const API_BASE_URL = '/api';

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  withCredentials: true
});

let isRefreshing = false;
let failedQueue = [];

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
    
    if (error.response && error.response.status === 401 && error.response.data?.code === 'TOKEN_EXPIRED' && !originalRequest._retry) {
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
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login';
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    if (error.response && error.response.status === 401 && !originalRequest.url.includes('/auth/login')) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }

    return Promise.reject(error);
  }
);

export const authAPI = {
  login: (data) => axiosInstance.post('/auth/login', data),
  logout: () => axiosInstance.post('/auth/logout'),
  profile: () => axiosInstance.get('/auth/profile'),
  refresh: () => axiosInstance.post('/auth/refresh')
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
  standardize: (data) => axiosInstance.post('/ai/standardize', data),
  check: (data) => axiosInstance.post('/ai/check', data),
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