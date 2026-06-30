<template>
  <div class="project-list-page">
    <div class="page-header">
      <h2>项目管理</h2>
      <el-button type="primary" @click="openCreateModal">
        <el-icon><component :is="componentMap['Plus']" /></el-icon>
        新建项目
      </el-button>
    </div>
    
    <el-card>
      <el-table :data="flatProjects" border style="width: 100%">
        <el-table-column prop="name" label="项目" min-width="200">
          <template #default="scope">
            <span :style="{ paddingLeft: `${(scope.row.level || 0) * 20}px` }">
              <span v-if="scope.row.children?.length > 0" class="expand-icon">▶</span>
              <span v-else class="expand-placeholder">•</span>
              {{ scope.row.name }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="250" align="center">
          <template #default="scope">
            <span class="action-buttons">
              <el-button v-if="canManage(scope.row)" type="text" @click="openEditModal(scope.row)">编辑</el-button>
              <el-button v-if="canManage(scope.row)" type="text" @click="deleteProject(scope.row)">删除</el-button>
              <el-button v-if="!isSubProject(scope.row) && canManage(scope.row)" type="text" @click="openSubProjectModal(scope.row)">添加子项目</el-button>
            </span>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
    
    <el-dialog :title="modalTitle" v-model="modalVisible" width="400px">
      <el-form :model="form" label-width="80px">
        <el-form-item label="项目名称" prop="name">
          <el-input v-model="form.name" placeholder="请输入项目名称" />
        </el-form-item>
        <el-form-item v-if="modalType === 'sub'" label="父项目">
          <el-tag>{{ editingParent?.name }}</el-tag>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="modalVisible = false">取消</el-button>
        <el-button type="primary" @click="saveProject">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, markRaw, onMounted } from 'vue';
import { Plus } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { projectAPI, isAuthError } from '../../api';
import { isAdmin, getUser } from '../../utils/auth';

const componentMap = {
  Plus: markRaw(Plus)
};

const currentUser = getUser();
const currentUserId = currentUser?.id;

const projects = ref([]);
const projectTree = ref([]);
const modalVisible = ref(false);
const modalTitle = ref('');
const modalType = ref('create');
const editingItem = ref(null);
const editingParent = ref(null);
const form = ref({
  name: ''
});

function canManage(row) {
  if (isAdmin()) return true;
  if (!currentUserId || row.created_by === undefined) return false;
  if (String(row.created_by) === String(currentUserId)) return true;
  return false;
}

function isSubProject(row) {
  return (row.level || 0) >= 1;
}

const flatProjects = computed(() => {
  const result = [];
  function flatten(nodes, level = 0) {
    nodes.forEach(node => {
      result.push({ ...node, level });
      if (node.children && node.children.length > 0) {
        flatten(node.children, level + 1);
      }
    });
  }
  flatten(projectTree.value);
  return result;
});

async function loadProjects() {
  try {
    const response = await projectAPI.getAll();
    projects.value = response.data.projects;
    projectTree.value = response.data.projects;
  } catch (e) {
    if (isAuthError(e)) return;
    ElMessage.error('加载项目列表失败');
  }
}

function openCreateModal() {
  modalType.value = 'create';
  modalTitle.value = '新建一级项目';
  editingItem.value = null;
  editingParent.value = null;
  form.value = { name: '' };
  modalVisible.value = true;
}

function openEditModal(data) {
  modalType.value = 'edit';
  modalTitle.value = '修改项目名称';
  editingItem.value = data;
  editingParent.value = null;
  form.value = { name: data.name };
  modalVisible.value = true;
}

function openSubProjectModal(data) {
  modalType.value = 'sub';
  modalTitle.value = '新建子项目';
  editingItem.value = null;
  editingParent.value = data;
  form.value = { name: '' };
  modalVisible.value = true;
}

async function saveProject() {
  if (!form.value.name.trim()) {
    ElMessage.warning('请输入项目名称');
    return;
  }
  try {
    if (modalType.value === 'edit') {
      await projectAPI.update(editingItem.value.id, { name: form.value.name });
      ElMessage.success('修改成功');
    } else {
      const parentId = modalType.value === 'sub' ? editingParent.value.id : null;
      await projectAPI.create({ name: form.value.name, parent_id: parentId });
      ElMessage.success('创建成功');
    }
    modalVisible.value = false;
    await loadProjects();
  } catch (e) {
    ElMessage.error(e.response?.data?.error || '操作失败');
  }
}

async function deleteProject(data) {
  try {
    await ElMessageBox.confirm('确定要删除该项目吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    });
    await projectAPI.delete(data.id);
    ElMessage.success('删除成功');
    await loadProjects();
  } catch (e) {
    if (e !== 'cancel') {
      ElMessage.error(e.response?.data?.error || '删除失败');
    }
  }
}

onMounted(() => {
  loadProjects();
});
</script>

<style scoped>
.project-list-page {
  width: 100%;
  max-width: 100%;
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

.expand-icon {
  display: inline-block;
  width: 16px;
  font-size: 12px;
  color: #909399;
}

.expand-placeholder {
  display: inline-block;
  width: 16px;
  font-size: 12px;
  color: #d9d9d9;
  text-align: center;
}

.action-buttons {
  display: flex;
  gap: 12px;
}
</style>
