import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src')
    }
  },
  base: '/weekly/',
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        timeout: 180000,
        proxyTimeout: 180000,
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq, req) => {
            // 防止代理缓冲 SSE 数据
            req.paused || null;
          });
          proxy.on('proxyRes', (proxyRes, req, res) => {
            // 对 SSE 响应不做缓冲，按块转发
            const ct = proxyRes.headers['content-type'];
            if (ct && String(ct).indexOf('text/event-stream') > -1) {
              res.setHeader('X-Accel-Buffering', 'no');
              res.setHeader('Cache-Control', 'no-cache, no-transform');
            }
          });
        }
      }
    }
  }
})