export function setToken(token) {
  localStorage.setItem('token', token);
}

export function getToken() {
  return localStorage.getItem('token');
}

export function removeToken() {
  localStorage.removeItem('token');
}

export function setUser(user) {
  localStorage.setItem('user', JSON.stringify(user));
}

export function getUser() {
  const user = localStorage.getItem('user');
  return user ? JSON.parse(user) : null;
}

export function removeUser() {
  localStorage.removeItem('user');
}

function decodeJwtPayload(token) {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(normalized.length + (4 - normalized.length % 4) % 4, '=');
    return JSON.parse(atob(padded));
  } catch (e) {
    return null;
  }
}

export function isTokenExpired(token = getToken()) {
  if (!token) return true;
  const payload = decodeJwtPayload(token);
  if (!payload || !payload.exp) return false;
  return payload.exp * 1000 <= Date.now();
}

export function isLoggedIn() {
  const token = getToken();
  if (!token) return false;
  if (isTokenExpired(token)) {
    logout();
    return false;
  }
  return true;
}

export function isAdmin() {
  const user = getUser();
  return user && user.is_admin === 1;
}

export function logout() {
  removeToken();
  removeUser();
}

export function getRoleLabel(role) {
  const roles = {
    product_engineer: '产品工程师',
    ui_designer: 'UI设计师',
    dev_engineer: '研发工程师',
    test_engineer: '测试工程师',
    admin: '管理员'
  };
  return roles[role] || role;
}
