<template>
  <div class="team-management-page">
    <div class="page-header">
      <h2>团队管理</h2>
      <el-button type="primary" @click="openCreateModal">
        <el-icon><component :is="componentMap['Plus']" /></el-icon>
        添加成员
      </el-button>
    </div>
    
    <el-card>
      <el-table :data="users" border fit style="width: 100%">
        <el-table-column prop="username" label="账号" min-width="120" />
        <el-table-column prop="display_name" label="姓名" min-width="120" />
        <el-table-column prop="role_type" label="角色" min-width="140">
          <template #default="scope">
            <el-tag :type="getRoleTagType(scope.row.role_type)">
              {{ getRoleLabel(scope.row.role_type) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="is_admin" label="管理员" min-width="100">
          <template #default="scope">
            <el-tag :type="scope.row.is_admin === 1 ? 'danger' : 'info'">
              {{ scope.row.is_admin === 1 ? '是' : '否' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="is_active" label="状态" min-width="100">
          <template #default="scope">
            <el-tag :type="scope.row.is_active === 1 ? 'success' : 'warning'">
              {{ scope.row.is_active === 1 ? '启用' : '禁用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" min-width="320">
          <template #default="scope">
            <span class="action-buttons">
              <el-button type="text" @click="openEditModal(scope.row)">编辑</el-button>
              <el-button type="text" @click="openResetModal(scope.row)">重置密码</el-button>
              <el-button 
                v-if="(scope.row.username === 'laodeng' && hasOtherAdmins) || (scope.row.username !== 'laodeng' && (scope.row.is_admin !== 1 || hasOtherAdmins))" 
                type="text" 
                @click="toggleStatus(scope.row)"
              >
                {{ scope.row.is_active === 1 ? '禁用' : '启用' }}
              </el-button>
              <el-button v-if="scope.row.username !== 'laodeng'" type="text" @click="deleteUser(scope.row)">删除</el-button>
            </span>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
    
    <el-dialog :title="modalTitle" v-model="modalVisible" width="500px">
      <el-form :model="form" label-width="100px" :label-position="'right'">
        <el-form-item label="账号" prop="username">
          <el-input v-model="form.username" :disabled="modalType === 'edit' && editingItem?.username === 'laodeng'" placeholder="请输入账号" />
        </el-form-item>
        <el-form-item label="姓名" prop="display_name">
          <el-input v-model="form.display_name" placeholder="请输入姓名" />
        </el-form-item>
        <el-form-item v-if="modalType !== 'reset'" label="密码" prop="password">
          <el-input v-model="form.password" type="password" placeholder="请输入密码" />
        </el-form-item>
        <el-form-item v-if="modalType === 'reset'" label="新密码" prop="password">
          <el-input v-model="form.password" type="password" placeholder="请输入新密码" />
        </el-form-item>
        <el-form-item label="角色">
          <el-select v-model="form.role_type">
            <el-option label="产品工程师" value="product_engineer" />
            <el-option label="UI设计师" value="ui_designer" />
            <el-option label="研发工程师" value="dev_engineer" />
            <el-option label="测试工程师" value="test_engineer" />
          </el-select>
        </el-form-item>
        <el-form-item label="是否管理员">
          <el-switch v-model="form.is_admin" active-value="1" inactive-value="0" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="modalVisible = false">取消</el-button>
        <el-button type="primary" @click="saveUser">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>import { ref, markRaw, onMounted } from 'vue';
import { Plus } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { userAPI } from '../../api';
const componentMap = {
 Plus: markRaw(Plus)
};
const users = ref([]);
const hasOtherAdmins = ref(false);
const modalVisible = ref(false);
const modalTitle = ref('');
const modalType = ref('create');
const editingItem = ref(null);
const form = ref({
 username: '',
 display_name: '',
 password: '',
 role_type: 'dev_engineer',
 is_admin: '0'
});
function getRoleLabel(role) {
 const roles = {
 product_engineer: '产品工程师',
 ui_designer: 'UI设计师',
 dev_engineer: '研发工程师',
 test_engineer: '测试工程师'
 };
 return roles[role] || role;
}
function getRoleTagType(role) {
 const types = {
 product_engineer: 'purple',
 ui_designer: 'pink',
 dev_engineer: 'primary',
 test_engineer: 'success',
 admin: 'danger'
 };
 return types[role] || 'info';
}
async function loadUsers() {
 try {
 const response = await userAPI.getAll();
 users.value = response.data.users;
 hasOtherAdmins.value = users.value.filter(u => u.is_admin === 1 && u.username !== 'laodeng').length > 0;
 }
 catch (e) {
 ElMessage.error('加载用户列表失败');
 }
}
function openCreateModal() {
 modalType.value = 'create';
 modalTitle.value = '添加成员';
 editingItem.value = null;
 form.value = {
 username: '',
 display_name: '',
 password: '',
 role_type: 'dev_engineer',
 is_admin: '0'
 };
 modalVisible.value = true;
}
function openEditModal(data) {
 modalType.value = 'edit';
 modalTitle.value = '编辑成员';
 editingItem.value = data;
 form.value = {
 username: data.username,
 display_name: data.display_name,
 password: '',
 role_type: data.role_type,
 is_admin: data.is_admin.toString()
 };
 modalVisible.value = true;
}
function openResetModal(data) {
 modalType.value = 'reset';
 modalTitle.value = '重置密码';
 editingItem.value = data;
 form.value = {
 username: data.username,
 display_name: data.display_name,
 password: '',
 role_type: data.role_type,
 is_admin: data.is_admin.toString()
 };
 modalVisible.value = true;
}
async function saveUser() {
 if (modalType.value === 'create') {
 if (!form.value.username || !form.value.password || !form.value.display_name) {
 ElMessage.warning('请填写完整信息');
 return;
 }
 }
 else if (modalType.value === 'reset') {
 if (!form.value.password) {
 ElMessage.warning('请输入新密码');
 return;
 }
 }
 else if (modalType.value === 'edit') {
 if (!form.value.username || !form.value.display_name) {
 ElMessage.warning('请填写完整信息');
 return;
 }
 }
 try {
 if (modalType.value === 'create') {
 await userAPI.create({
 username: form.value.username,
 password: form.value.password,
 display_name: form.value.display_name,
 role_type: form.value.role_type,
 is_admin: form.value.is_admin === '1'
 });
 ElMessage.success('创建成功');
 }
 else if (modalType.value === 'reset') {
 await userAPI.resetPassword(editingItem.value.id, { password: form.value.password });
 ElMessage.success('密码重置成功');
 }
 else {
 await userAPI.update(editingItem.value.id, {
 username: form.value.username,
 display_name: form.value.display_name,
 role_type: form.value.role_type,
 is_admin: form.value.is_admin === '1',
 is_active: editingItem.value.is_active
 });
 ElMessage.success('更新成功');
 }
 modalVisible.value = false;
 await loadUsers();
 }
 catch (e) {
 ElMessage.error(e.response?.data?.error || '操作失败');
 }
}
async function toggleStatus(data) {
 const newStatus = data.is_active === 1 ? 0 : 1;
 try {
 await userAPI.update(data.id, {
 ...data,
 is_active: newStatus
 });
 ElMessage.success(newStatus === 1 ? '已启用' : '已禁用');
 await loadUsers();
 }
 catch (e) {
 ElMessage.error('操作失败');
 }
}
async function deleteUser(data) {
 try {
 await ElMessageBox.confirm('确定要删除该用户吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    });
 await userAPI.delete(data.id);
 ElMessage.success('删除成功');
 await loadUsers();
 }
 catch (e) {
 if (e !== 'cancel') {
 ElMessage.error(e.response?.data?.error || '删除失败');
 }
 }
}
onMounted(() => {
 loadUsers();
});
</script>

<style scoped>
.team-management-page {
  width: 100%;
  max-width: 100%;
  min-height: 100%;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding: 0 8px;
}

.page-header h2 {
  margin: 0;
  font-size: 20px;
}

:deep(.el-table) {
  width: 100% !important;
}

:deep(.el-table .el-table__cell) {
  white-space: nowrap;
}

:deep(.el-table__header .el-table__cell) {
  text-align: center;
}

:deep(.el-table .el-table__header-wrapper) {
  width: 100%;
}

:deep(.el-table .el-table__body-wrapper) {
  width: 100%;
}

:deep(.el-table .el-table__header-wrapper table) {
  width: 100%;
}

:deep(.el-table .el-table__body-wrapper table) {
  width: 100%;
}

.action-buttons {
  display: flex;
  gap: 12px;
}

:deep(.el-dialog) {
  padding: 24px;
}

:deep(.el-dialog__body) {
  padding: 24px 0;
}

:deep(.el-form-item) {
  margin-bottom: 24px;
}

:deep(.el-form-item__label) {
  font-size: 14px;
  font-weight: 500;
}

:deep(.el-dialog__footer) {
  padding: 16px 24px 24px;
}
</style>
