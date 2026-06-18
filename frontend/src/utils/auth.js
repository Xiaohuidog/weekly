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

export function isLoggedIn() {
  return !!getToken();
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
    admin: '管理员'
  };
  return roles[role] || role;
}