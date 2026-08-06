<template>
  <div class="login-page">
    <div class="login-card">
      <div class="logo-section">
        <img src="/logo.ico" alt="logo" class="login-logo" />
        <h1>周报管理系统</h1>
      </div>
      <el-form :model="form" ref="formRef" label-width="80px" class="login-form" @submit.prevent @keyup.enter.native="handleLogin">
        <el-form-item label="账　号：" prop="username">
          <el-input v-model="form.username" placeholder="请输入账号" />
        </el-form-item>
        <el-form-item label="密　码：" prop="password">
          <el-input v-model="form.password" type="password" placeholder="请输入密码" />
        </el-form-item>
        <el-form-item label="验证码：" prop="captcha">
          <div class="captcha-container">
            <el-input v-model="form.captcha" placeholder="请输入验证码" class="captcha-input" />
            <canvas ref="captchaCanvas" class="captcha-image" @click="generateCaptcha" />
          </div>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" class="login-btn" @click.stop="handleLogin" :loading="loading">
            登录
          </el-button>
        </el-form-item>
      </el-form>
    </div>
    
    <div class="page-footer">
      <p>Copyright © 2026 xHui Studio</p>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import { authAPI } from '../../api';
import { setToken, setUser, removeToken, removeUser } from '../../utils/auth';
import { useRouter } from 'vue-router';

const router = useRouter();
const form = reactive({
  username: '',
  password: '',
  captcha: ''
});
const formRef = ref(null);
const loading = ref(false);
const captchaCanvas = ref(null);
const captchaCode = ref('');

function generateCaptcha() {
  const canvas = captchaCanvas.value;
  if (!canvas) return;
  
  const ctx = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  captchaCode.value = code;
  
  ctx.font = 'bold 45px Arial';
  ctx.textBaseline = 'middle';
  
  const colors = ['#333333', '#0066cc', '#009900', '#cc0000', '#993399', '#ff6600'];
  
  const charWidth = 28;
  const totalWidth = code.length * charWidth;
  const startX = (width - totalWidth) / 2;
  
  for (let i = 0; i < code.length; i++) {
    const x = startX + charWidth * i;
    const y = height / 2;
    const rotate = (Math.random() - 0.5) * 0.1;
    const color = colors[Math.floor(Math.random() * colors.length)];
    
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotate);
    ctx.fillStyle = color;
    ctx.fillText(code[i], 0, 0);
    ctx.restore();
  }
  
  for (let i = 0; i < 2; i++) {
    ctx.strokeStyle = '#cccccc';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(Math.random() * width, Math.random() * height);
    ctx.lineTo(Math.random() * width, Math.random() * height);
    ctx.stroke();
  }
  
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = '#dddddd';
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

onMounted(() => {
  removeToken();
  removeUser();
  generateCaptcha();
});

async function handleLogin() {
  if (!form.username || !form.password) {
    ElMessage.error('请输入账号和密码');
    return;
  }
  
  if (!form.captcha) {
    ElMessage.error('请输入验证码');
    return;
  }
  
  if (form.captcha.toLowerCase() !== captchaCode.value.toLowerCase()) {
    ElMessage.error('验证码错误，请重试');
    generateCaptcha();
    form.captcha = '';
    return;
  }
  
  loading.value = true;
  
  try {
    const response = await authAPI.login(form);
    const { token, user } = response.data;
    
    setToken(token);
    setUser(user);
    
    ElMessage.success('登录成功');
    
    setTimeout(() => {
      window.location.href = window.location.origin + '/weekly/';
    }, 500);
  } catch (error) {
    const status = error.response?.status;
    const message = error.response?.data?.error;
    if (status === 401) {
      ElMessage.error(message || '账号或密码错误，请重试');
    } else if (status === 429) {
      ElMessage.error(message || '登录尝试次数过多，请稍后再试');
    } else {
      ElMessage.error('登录服务暂不可用，请稍后重试');
    }
    generateCaptcha();
    form.captcha = '';
    removeToken();
    removeUser();
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  position: relative;
}

.login-card {
  width: 400px;
  padding: 40px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.1);
}

.logo-section {
  text-align: center;
  margin-bottom: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.login-logo {
  width: 40px;
  height: 40px;
  object-fit: contain;
}

.logo-section h1 {
  font-size: 22px;
  color: #1a73e8;
  margin: 0;
}

.login-form {
  margin-bottom: 20px;
}

.login-btn {
  width: 100%;
}

.captcha-container {
  display: flex;
  gap: 10px;
  align-items: center;
  width: 100%;
}

.captcha-input {
  flex: 1;
}

.captcha-image {
  width: 130px;
  height: 40px;
  cursor: pointer;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
}

.page-footer {
  position: absolute;
  bottom: 20px;
  left: 0;
  right: 0;
  text-align: center;
  color: rgba(255, 255, 255, 0.7);
  font-size: 12px;
}
</style>
