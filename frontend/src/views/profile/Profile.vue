<template>
  <div class="profile-container">
    <div class="page-header">
      <h2>我的</h2>
    </div>

    <el-card class="profile-card" shadow="never">
      <div class="profile-info">
        <div class="avatar-wrap">
          <el-icon :size="60"><UserFilled /></el-icon>
        </div>
        <div class="info-list">
          <div class="info-item">
            <span class="info-label">账号：</span>
            <span class="info-value">{{ user?.username }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">姓名：</span>
            <span class="info-value">{{ user?.display_name }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">职务：</span>
            <span class="info-value">{{ roleLabel }}</span>
          </div>
        </div>
      </div>
    </el-card>

    <el-card class="password-card" shadow="never">
      <template #header>
        <div class="card-header">密码修改</div>
      </template>

      <el-form
        ref="formRef"
        :model="formData"
        :rules="formRules"
        label-width="100px"
        label-position="right"
        class="password-form"
      >
        <el-form-item label="原密码：" prop="old_password">
          <el-input
            v-model="formData.old_password"
            type="password"
            show-password
            maxlength="18"
            placeholder="请输入原密码"
          />
        </el-form-item>
        <el-form-item label="新密码：" prop="new_password">
          <el-input
            v-model="formData.new_password"
            type="password"
            show-password
            maxlength="18"
            placeholder="请输入新密码（6-18位）"
          />
        </el-form-item>
        <el-form-item label="再一次：" prop="confirm_password">
          <el-input
            v-model="formData.confirm_password"
            type="password"
            show-password
            maxlength="18"
            placeholder="请再次输入新密码"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="submitting" @click="handleSubmit">
            确定修改
          </el-button>
        </el-form-item>
      </el-form>
    </el-card>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import { UserFilled } from '@element-plus/icons-vue';
import { authAPI } from '../../api';
import { getRoleLabel } from '../../utils/auth';

const formRef = ref(null);
const submitting = ref(false);
const user = ref(null);

const roleLabel = computed(() => {
  if (!user.value) return '';
  if (user.value.is_admin === 1) return '管理员';
  return getRoleLabel(user.value.role_type);
});

const formData = ref({
  old_password: '',
  new_password: '',
  confirm_password: ''
});

const validateConfirmPassword = (rule, value, callback) => {
  if (value === '') {
    callback(new Error('请再次输入新密码'));
  } else if (value !== formData.value.new_password) {
    callback(new Error('两次输入的新密码不一致'));
  } else {
    callback();
  }
};

const formRules = {
  old_password: [
    { required: true, message: '请输入原密码', trigger: 'blur' },
    { min: 1, max: 18, message: '原密码长度不超过18位', trigger: 'blur' }
  ],
  new_password: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 6, max: 18, message: '新密码长度为 6-18 位', trigger: 'blur' }
  ],
  confirm_password: [
    { required: true, message: '请再次输入新密码', trigger: 'blur' },
    { validator: validateConfirmPassword, trigger: 'blur' }
  ]
};

async function loadProfile() {
  try {
    const res = await authAPI.profile();
    user.value = res.data.user;
  } catch (e) {
    const msg = e?.response?.data?.error || '获取用户信息失败';
    ElMessage.error(msg);
  }
}

async function handleSubmit() {
  if (!formRef.value) return;
  await formRef.value.validate(async (valid) => {
    if (!valid) return;

    submitting.value = true;
    try {
      const res = await authAPI.changePassword({
        old_password: formData.value.old_password,
        new_password: formData.value.new_password,
        confirm_password: formData.value.confirm_password
      });
      ElMessage.success(res.data?.message || '密码修改成功');
      formData.value = {
        old_password: '',
        new_password: '',
        confirm_password: ''
      };
      formRef.value?.clearValidate();
    } catch (e) {
      const msg = e?.response?.data?.error || '密码修改失败，请重试';
      ElMessage.error(msg);
    } finally {
      submitting.value = false;
    }
  });
}

onMounted(() => {
  loadProfile();
});
</script>

<style scoped>
.profile-container {
  width: 100%;
  max-width: 100%;
  min-height: 100%;
}

.page-header {
  display: flex;
  align-items: center;
  margin-bottom: 20px;
  padding: 0 8px;
}

.page-header h2 {
  margin: 0;
  font-size: 20px;
}

.profile-card,
.password-card {
  margin-bottom: 20px;
  border-radius: 8px;
}

.profile-info {
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 8px 4px;
}

.avatar-wrap {
  width: 100px;
  height: 100px;
  border-radius: 50%;
  background: #eef2ff;
  color: #6366f1;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.info-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.info-item {
  font-size: 15px;
  line-height: 1.6;
}

.info-label {
  color: #6b7280;
  margin-right: 6px;
}

.info-value {
  color: #1f2937;
  font-weight: 500;
}

.card-header {
  font-size: 16px;
  font-weight: 600;
  color: #1f2937;
}

.password-form {
  max-width: 480px;
}
</style>
