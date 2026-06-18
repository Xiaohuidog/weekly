<template>
  <router-view v-slot="{ Component }">
    <template v-if="isLoginPage">
      <component :is="Component" />
    </template>
    <template v-else>
      <Layout>
        <component :is="Component" />
      </Layout>
    </template>
  </router-view>
</template>

<script setup>import { computed } from 'vue';
import { useRoute } from 'vue-router';
import Layout from './components/Layout.vue';
const route = useRoute();
const isLoginPage = computed(() => route.path === '/login');
</script>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  background: #f5f7fa;
}

::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}

::-webkit-scrollbar-track {
  background: #f1f1f1;
}

::-webkit-scrollbar-thumb {
  background: #c1c1c1;
  border-radius: 3px;
}

::-webkit-scrollbar-thumb:hover {
  background: #a1a1a1;
}
</style>