<template>
  <div class="layout-container">
    <header class="header">
      <div class="logo">
        <img src="/logo.ico" alt="logo" class="logo-image" />
        <span>周报管理系统</span>
      </div>
      <div class="user-info">
        <div class="user-profile" @click="goToProfile">
          <el-icon class="user-avatar"><UserFilled /></el-icon>
          <span>{{ user?.display_name }}</span>
        </div>
        <el-dropdown>
          <span class="dropdown-trigger">
            <el-icon><SwitchButton /></el-icon>
          </span>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item @click="handleLogout">退出登录</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
    </header>
    
    <aside class="sidebar">
      <nav class="sidebar-nav">
        <a v-for="item in menuItems" :key="item.path" :href="resolveHref(item.path)"
           :class="{ active: currentRoute === item.path }" class="nav-item" @click="navigateTo($event, item.path)">
          <span class="nav-icon">{{ item.icon }}</span>
          <span class="nav-text">{{ item.label }}</span>
        </a>
        
        <template v-if="isAdminUser">
          <div class="nav-divider"></div>
          
          <a v-for="item in adminMenuItems" :key="item.path" :href="resolveHref(item.path)"
             :class="{ active: currentRoute === item.path }" class="nav-item" @click="navigateTo($event, item.path)">
            <span class="nav-icon">{{ item.icon }}</span>
            <span class="nav-text">{{ item.label }}</span>
          </a>
        </template>
      </nav>
      
      <div class="copyright">
        Copyright © 2026<br>xHui Studio
      </div>
    </aside>
    
    <main class="main-content">
      <slot />
    </main>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { SwitchButton, UserFilled } from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';
import { authAPI } from '../api';
import { logout } from '../utils/auth';

const router = useRouter();
const route = useRoute();

const menuItems = [
  { path: '/', label: '我的周报', icon: '📄' },
  { path: '/report/write', label: '写周报', icon: '📝' },
  { path: '/projects', label: '项目管理', icon: '📁' },
];

const adminMenuItems = [
  { path: '/team', label: '团队管理', icon: '👥' },
  { path: '/summary', label: '周报汇总', icon: '📊' },
  { path: '/stats', label: '报表分析', icon: '📈' },
];

const user = computed(() => {
  const u = localStorage.getItem('user');
  return u ? JSON.parse(u) : null;
});

const isAdminUser = computed(() => user.value?.is_admin === 1);
const currentRoute = computed(() => route.path);

async function handleLogout() {
  try {
    await authAPI.logout();
  } catch (e) {
    console.error(e);
  } finally {
    logout();
    ElMessage.success('已退出登录');
    router.push('/login');
  }
}

function goToProfile() {
  router.push('/profile');
}

function resolveHref(path) {
  return router.resolve(path).href;
}

function navigateTo(event, path) {
  if (event) {
    event.preventDefault();
  }
  if (route.path !== path) {
    router.push(path).catch(() => {
      window.location.href = resolveHref(path);
    });
  }
}
</script>

<style scoped>
.layout-container {
  display: flex;
  min-height: 100vh;
  background: #f5f7fa;
}

.header {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: 64px;
  background: #fff;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 20px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  z-index: 100;
}

.logo {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 18px;
  font-weight: 600;
  color: #1a73e8;
}

.logo-image {
  width: 32px;
  height: 32px;
  object-fit: contain;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 16px;
  color: #666;
}

.user-profile {
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 4px;
  transition: background 0.2s;
}

.user-profile:hover {
  background: #f3f4f6;
}

.user-avatar {
  font-size: 18px;
  color: #1a73e8;
}

.dropdown-trigger {
  cursor: pointer;
  font-size: 20px;
  color: #f56c6c;
}

.dropdown-trigger:hover {
  color: #ff7875;
}

.sidebar {
  position: fixed;
  top: 64px;
  left: 0;
  bottom: 0;
  width: 180px;
  background: #001529;
  padding-top: 16px;
  transition: width 0.3s;
  z-index: 90;
}.sidebar-nav {
  display: flex;
  flex-direction: column;
  padding: 0 8px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 12px 16px;
  color: rgba(255, 255, 255, 0.7);
  text-decoration: none;
  text-align: left;
  border: 0;
  border-radius: 4px;
  margin-bottom: 4px;
  background: transparent;
  cursor: pointer;
  transition: all 0.2s;
}

.nav-item:hover,
.nav-item.active {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

.nav-icon {
  font-size: 18px;
}

.nav-text {
  font-size: 14px;
}

.nav-divider {
  height: 1px;
  background: rgba(255, 255, 255, 0.1);
  margin: 8px 0;
}

.copyright {
  position: absolute;
  bottom: 20px;
  left: 0;
  right: 0;
  text-align: center;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.5);
  padding: 0 16px;
}

.main-content {
  margin-top: 64px;
  margin-left: 180px;
  padding: 24px;
  flex: 1;
  min-height: calc(100vh - 64px);
  width: calc(100% - 180px);
  max-width: none;
}
</style>
