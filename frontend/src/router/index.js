import { createRouter, createWebHistory } from 'vue-router';
import { isLoggedIn, isAdmin } from '../utils/auth';

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('../views/login/Login.vue')
  },
  {
    path: '/',
    name: 'Home',
    component: () => import('../views/report/ReportList.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/profile',
    name: 'Profile',
    component: () => import('../views/profile/Profile.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/report/write',
    name: 'WriteReport',
    component: () => import('../views/report/WriteReport.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/report/:id',
    name: 'ViewReport',
    component: () => import('../views/report/ViewReport.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/projects',
    name: 'ProjectList',
    component: () => import('../views/project/ProjectList.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/team',
    name: 'TeamManagement',
    component: () => import('../views/team/TeamManagement.vue'),
    meta: { requiresAuth: true, requiresAdmin: true }
  },
  {
    path: '/summary',
    name: 'Summary',
    component: () => import('../views/summary/Summary.vue'),
    meta: { requiresAuth: true, requiresAdmin: true }
  },
  {
    path: '/stats',
    name: 'Stats',
    component: () => import('../views/stats/Stats.vue'),
    meta: { requiresAuth: true, requiresAdmin: true }
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: () => {
      return isLoggedIn() ? '/' : '/login';
    }
  }
];

const router = createRouter({
  history: createWebHistory('/weekly/'),
  routes
});

router.beforeEach((to, from, next) => {
  if (to.path === '/login') {
    next();
    return;
  }
  
  if (to.meta.requiresAuth && !isLoggedIn()) {
    next('/login');
    return;
  }
  
  if (to.meta.requiresAdmin && !isAdmin()) {
    next('/');
    return;
  }
  
  next();
});

export default router;