<template>
  <div class="report-list-page">
    <div class="page-header">
      <h2>我的周报</h2>
      <el-button type="primary" @click="goToWrite">
        <el-icon><component :is="componentMap['Plus']" /></el-icon>
        写周报
      </el-button>
    </div>
    
    <el-card class="report-card">
      <div class="week-selector">
        <span>工作周：</span>
        <el-select v-model="selectedWeek" @change="loadReports">
          <el-option v-for="week in weekOptions" :key="week.value" :label="week.label" :value="week.value" />
        </el-select>
      </div>
      
      <div v-if="loading" class="loading-center">
        <el-loading text="加载中..." />
      </div>
      
      <div v-else-if="!hasReport" class="empty-state">
        <el-icon class="empty-icon"><component :is="componentMap['FileText']" /></el-icon>
        <p>本周暂无周报</p>
        <el-button type="primary" @click="goToWrite">立即填写</el-button>
      </div>
      
      <div v-else>
        <div class="report-header">
          <div class="week-label">
            <span>{{ currentWeekLabel }}</span>
            <el-tag :type="report.status === 'submitted' ? 'success' : 'warning'" class="status-tag">
              {{ report.status === 'submitted' ? '已提交' : '草稿' }}
            </el-tag>
          </div>
          <div class="header-right">
            <el-button v-if="report.status !== 'submitted'" type="text" @click="clearReport" class="clear-btn">
              清空
            </el-button>
            <el-button type="text" @click="deleteCurrentReport" class="delete-btn">
              <el-icon><component :is="componentMap['Delete']" /></el-icon>
              删除
            </el-button>
          </div>
        </div>
        
        <div v-if="report.status === 'submitted'" class="submit-time">
          提交时间：{{ formatTime(report.submitted_at) }}
        </div>
        
        <div v-if="report.status === 'submitted'" class="submitted-content">
          <div v-for="(section, idx) in reportSections" :key="idx" class="submitted-section">
            <div class="project-title">
              {{ allProjects.find(p => p.id === section.projectId)?.name || '未知项目' }}：
            </div>
            <ul class="content-list">
              <li v-for="(item, itemIdx) in section.items" :key="itemIdx" class="content-item">
                {{ itemIdx + 1 }}. {{ removeNumbering(item.content) }}
              </li>
            </ul>
          </div>
        </div>
        
        <div v-else class="project-sections">
          <div v-for="(section, idx) in reportSections" :key="idx" class="project-section">
            <div class="section-header">
              <el-select v-model="section.projectId" @change="onProjectChange(idx)">
                <el-option v-for="p in allProjects" :key="p.id" :label="p.name" :value="p.id" />
              </el-select>
              <el-button type="text" @click="removeSection(idx)">
                删除
              </el-button>
            </div>
            
            <div class="editor-content-list">
              <div v-for="(item, itemIdx) in section.items" :key="itemIdx" class="editor-content-item">
                <el-input 
                  v-model="item.content" 
                  type="textarea" 
                  :disabled="polishing"
                  placeholder="请输入完成内容"
                  :rows="2"
                />
                <el-button 
                  type="text" 
                  @click="removeItem(idx, itemIdx)"
                  class="remove-btn"
                >
                  删除
                </el-button>
              </div>
            </div>
            
            <el-button 
              type="text" 
              @click="addItem(idx)"
              class="add-item-btn"
            >
              + 添加内容
            </el-button>
          </div>
        </div>
        
        <div v-if="report.status !== 'submitted'" class="add-section">
          <el-button type="text" @click="addSection">
            <el-icon><component :is="componentMap['Plus']" /></el-icon>
            + 添加项目
          </el-button>
        </div>
        
        <div v-if="report.status !== 'submitted'" class="action-buttons">
          <el-button @click="saveDraft">保存草稿</el-button>
          <el-button type="primary" @click="polishReport" :loading="polishing">AI润色</el-button>
          <el-button type="success" @click="submitReport">提交周报</el-button>
        </div>
      </div>
    </el-card>
    
    <el-dialog v-model="polishing" width="480px" :close-on-click-modal="false" :close-on-press-escape="false" :show-close="false" title="AI正在润色...">
      <div class="polishing-content">
        <div class="polishing-spinner">
          <el-icon :size="48" color="#409eff"><Loading /></el-icon>
        </div>
        <div class="polishing-text">正在智能润色您的周报内容，请稍候...</div>
      </div>
    </el-dialog>
    
    <div class="history-section">
      <h3>历史周报</h3>
      <el-table :data="historyReports" border :empty-text="'没有数据'">
        <el-table-column prop="week_start_date" label="工作周" min-width="200">
          <template #default="scope">
            {{ getWeekLabel(scope.row.week_start_date) }}
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态">
          <template #default="scope">
            <el-tag :type="scope.row.status === 'submitted' ? 'success' : 'warning'">
              {{ scope.row.status === 'submitted' ? '已提交' : '草稿' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="submitted_at" label="提交时间" min-width="160" align="center">
          <template #default="scope">
            <div class="cell-center">{{ formatTimeNoSecond(scope.row.submitted_at) }}</div>
          </template>
        </el-table-column>
        <el-table-column label="操作" min-width="120">
          <template #default="scope">
            <div class="table-action-buttons">
              <el-button type="text" @click="viewReport(scope.row.id)">查看</el-button>
              <el-button v-if="scope.row.status !== 'submitted'" type="text" @click="editReport(scope.row)">编辑</el-button>
              <el-button v-if="scope.row.status !== 'submitted'" type="text" class="delete-btn" @click="deleteHistoryReport(scope.row)">删除</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, markRaw, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { Plus, Document, Loading, Delete } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { reportAPI, projectAPI, aiAPI, isAuthError } from '../../api';
import { getWeekOptions, getWeekRange, formatDateFull } from '../../utils/week';

const router = useRouter();
const componentMap = {
  Plus: markRaw(Plus),
  FileText: markRaw(Document),
  Loading: markRaw(Loading),
  Delete: markRaw(Delete)
};

const weekOptions = ref([]);
const selectedWeek = ref('');
const report = ref(null);
const reportSections = ref([]);
const allProjects = ref([]);
const historyReports = ref([]);
const showReminder = ref(false);
const reminderText = ref('');
const loading = ref(false);
const polishing = ref(false);

const currentWeekLabel = computed(() => {
  const week = weekOptions.value.find(w => w.value === selectedWeek.value);
  return week?.label || '';
});

const hasReport = computed(() => report.value !== null);

function formatTime(time) {
  if (!time) return '-';
  const date = new Date(time);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}/${m}/${d} ${hh}:${mm}`;
}

function formatTimeNoSecond(time) {
  if (!time) return '-';
  const date = new Date(time);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

function getWeekLabel(weekStartDate) {
  const week = weekOptions.value.find(w => w.value === weekStartDate);
  return week?.label || weekStartDate;
}

async function loadProjects() {
  try {
    const response = await projectAPI.getAll();
    allProjects.value = flattenProjects(response.data.projects);
  } catch (e) {
    console.error('Failed to load projects:', e);
    if (isAuthError(e)) return;
    ElMessage.error('加载项目列表失败');
  }
}

function flattenProjects(projects, parentName = '') {
  const result = [];
  projects.forEach(p => {
    const name = parentName ? `${parentName} / ${p.name}` : p.name;
    result.push({ id: p.id, name });
    if (p.children && p.children.length > 0) {
      result.push(...flattenProjects(p.children, name));
    }
  });
  return result;
}

async function loadReports() {
  loading.value = true;
  try {
    const response = await reportAPI.getMy();
    const myReports = response.data.reports;
    historyReports.value = myReports.filter(r => r.week_start_date !== selectedWeek.value);
    const currentReport = myReports.find(r => r.week_start_date === selectedWeek.value);
    
    if (currentReport) {
      report.value = currentReport;
      const detailResponse = await reportAPI.getById(currentReport.id);
      const items = detailResponse.data.items;
      const projectMap = {};
      items.forEach(item => {
        if (!projectMap[item.project_id]) {
          projectMap[item.project_id] = [];
        }
        projectMap[item.project_id].push({ content: item.content });
      });
      reportSections.value = Object.entries(projectMap).map(([projectId, items]) => ({
        projectId: parseInt(projectId),
        items
      }));
    } else {
      report.value = null;
      reportSections.value = [{ projectId: allProjects.value[0]?.id || null, items: [{ content: '' }] }];
    }
    
    checkReminder(myReports);
  } catch (e) {
    console.error('Failed to load reports:', e);
    if (isAuthError(e)) return;
    ElMessage.error('加载周报失败');
  } finally {
    loading.value = false;
  }
}

function checkReminder(reports) {
  const today = new Date();
  const currentWeek = getWeekRange(today);
  const hasCurrentReport = reports.some(r => r.week_start_date === currentWeek.startFull);
  if (!hasCurrentReport && currentWeek.start <= today && today <= currentWeek.end) {
    showReminder.value = true;
    reminderText.value = '本周周报尚未提交，请及时填写！';
  }
}

function addSection() {
  reportSections.value.push({
    projectId: allProjects.value[0]?.id || null,
    items: [{ content: '' }]
  });
}

function removeSection(idx) {
  if (reportSections.value.length > 1) {
    reportSections.value.splice(idx, 1);
  }
}

function addItem(sectionIdx) {
  reportSections.value[sectionIdx].items.push({ content: '' });
}

function removeItem(sectionIdx, itemIdx) {
  const items = reportSections.value[sectionIdx].items;
  if (items.length > 1) {
    items.splice(itemIdx, 1);
  }
}

function onProjectChange(idx) {
  if (!reportSections.value[idx].projectId) {
    reportSections.value[idx].projectId = allProjects.value[0]?.id || null;
  }
}

async function saveDraft() {
  await saveReport('draft');
}

async function submitReport() {
  if (report.value?.status === 'submitted') {
    try {
      await ElMessageBox.confirm(
        '该工作周已有提交的周报，确定要覆盖吗？',
        '提示',
        {
          confirmButtonText: '确定',
          cancelButtonText: '取消',
          type: 'warning'
        }
      );
    } catch {
      ElMessage.info('已取消提交');
      return;
    }
  }
  await saveReport('submit');
}

async function saveReport(action) {
  const items = [];
  reportSections.value.forEach(section => {
    section.items.forEach(item => {
      if (item.content.trim()) {
        items.push({
          project_id: section.projectId,
          content: item.content.trim()
        });
      }
    });
  });
  
  if (items.length === 0) {
    ElMessage.warning('请至少填写一条完成内容');
    return;
  }
  
  loading.value = true;
  try {
    if (report.value) {
      await reportAPI.update(report.value.id, { items });
    } else {
      const response = await reportAPI.create({
        week_start_date: selectedWeek.value,
        items
      });
      report.value = { id: response.data.id };
    }
    
    if (action === 'submit') {
      await reportAPI.submit(report.value.id);
      ElMessage.success('周报提交成功');
    } else {
      ElMessage.success('草稿保存成功');
    }
    
    await loadReports();
  } catch (e) {
    ElMessage.error(action === 'submit' ? '提交失败' : '保存失败');
  } finally {
    loading.value = false;
  }
}

async function polishReport() {
  const reportData = {
    projects: reportSections.value.map(section => ({
      projectName: allProjects.value.find(p => p.id === section.projectId)?.name || '未知项目',
      items: section.items.map(item => removeNumbering(item.content))
    }))
  };
  
  polishing.value = true;
  try {
    const response = await aiAPI.polish({ reportData });
    const result = response.data.result;
    if (result.projects) {
      result.projects.forEach((project, idx) => {
        if (reportSections.value[idx]) {
          const validItems = project.items.filter(item => item && item.trim()).map(item => ensureEndPeriod(item));
          reportSections.value[idx].items = validItems.map(content => ({ content }));
        }
      });
      ElMessage.success('AI润色完成');
    }
  } catch (e) {
    ElMessage.error('AI润色失败');
  } finally {
    polishing.value = false;
  }
}

function removeNumbering(text) {
  if (!text) return text;
  const patterns = [
    /^[\u2460-\u24FF]\s*/,
    /^\d+\.\s*/,
    /^\d+\)\s*/,
    /^[\(\（]\d+[\)\）]\s*/,
    /^[-•●◆■]\s*/,
    /^\*\s*/
  ];
  return text.replace(patterns[0], '').replace(patterns[1], '').replace(patterns[2], '').replace(patterns[3], '').replace(patterns[4], '').replace(patterns[5], '').trim();
}

function addStandardNumbering(items) {
  const numberingChars = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];
  return items.map((item, idx) => {
    const char = idx < numberingChars.length ? numberingChars[idx] : `${idx + 1}.`;
    return `${char} ${item}`;
  });
}

function ensureEndPeriod(text) {
  if (!text) return text;
  const trimmed = text.trim();
  if (/[。！？!?.]$/.test(trimmed)) {
    return trimmed;
  }
  return trimmed + '。';
}

function goToWrite() {
  router.push(`/report/write?week=${selectedWeek.value}`);
}

function viewReport(id) {
  router.push(`/report/${id}`);
}

function editReport(r) {
  selectedWeek.value = r.week_start_date;
  loadReports();
}

function clearReport() {
  reportSections.value = [{ projectId: allProjects.value[0]?.id || null, items: [{ content: '' }] }];
  ElMessage.success('内容已清空');
}

async function deleteCurrentReport() {
  if (!report.value) return;
  try {
    await ElMessageBox.confirm('确定要删除该周报吗？此操作不可恢复', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    });
    await reportAPI.delete(report.value.id);
    ElMessage.success('周报已删除');
    await loadReports();
  } catch (e) {
    if (e !== 'cancel') {
      ElMessage.error(e.response?.data?.error || '删除失败');
    }
  }
}

async function deleteHistoryReport(row) {
  try {
    await ElMessageBox.confirm(`确定要删除 ${row.week_start_date} 的周报吗？此操作不可恢复`, '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    });
    await reportAPI.delete(row.id);
    ElMessage.success('周报已删除');
    await loadReports();
  } catch (e) {
    if (e !== 'cancel') {
      ElMessage.error(e.response?.data?.error || '删除失败');
    }
  }
}

onMounted(async () => {
  weekOptions.value = getWeekOptions();
  selectedWeek.value = weekOptions.value[0]?.value || '';
  await loadProjects();
  await loadReports();
});
</script>

<style scoped>
.polishing-content {
  padding: 24px 12px;
  text-align: center;
}

.polishing-spinner {
  margin-bottom: 16px;
  display: flex;
  justify-content: center;
  animation: spin 1s linear infinite;
}

.polishing-text {
  font-size: 15px;
  color: #606266;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.report-list-page {
  width: 100%;
  max-width: 100%;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.page-header h2 {
  margin: 0;
  font-size: 20px;
}

.report-card {
  margin-bottom: 24px;
}

.week-selector {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 20px;
  white-space: nowrap;
}

.week-selector :deep(.el-select) {
  flex: 1;
  min-width: 200px;
}

.loading-center {
  text-align: center;
  padding: 40px;
}

.empty-state {
  text-align: center;
  padding: 40px;
  color: #999;
}

.empty-icon {
  font-size: 48px;
  margin-bottom: 20px;
  color: #ddd;
}

.empty-state p {
  margin: 0 0 24px 0;
  font-size: 16px;
}

.report-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.week-label {
  display: flex;
  align-items: center;
  gap: 8px;
}

.status-tag {
  margin-left: 8px;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.clear-btn {
  color: #1677ff;
}

.delete-btn {
  color: #ff4d4f;
}

.week-label {
  font-size: 16px;
  font-weight: 600;
}

.submit-time {
  color: #999;
  font-size: 12px;
  margin-bottom: 16px;
}

.submitted-content {
  padding: 16px;
  border: 1px solid #e8e8e8;
  border-radius: 8px;
  background: #fafafa;
}

.submitted-section {
  margin-bottom: 20px;
}

.submitted-section:last-child {
  margin-bottom: 0;
}

.project-title {
  font-weight: 600;
  font-size: 15px;
  margin-bottom: 12px;
  color: #303133;
}

.submitted-content .content-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.submitted-content .content-item {
  padding: 2px 0;
  line-height: 1.4;
  color: #606266;
}

.project-sections {
  margin-bottom: 20px;
}

.project-section {
  border: 1px solid #e8e8e8;
  border-radius: 8px;
  padding: 16px;
  margin-bottom: 16px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.content-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.content-item {
  display: flex;
  gap: 12px;
}

.content-item :deep(.el-textarea) {
  flex: 1;
}

.remove-btn {
  color: #ff4d4f;
  align-self: flex-start;
}

.add-item-btn {
  color: #1677ff;
  margin-top: 12px;
}

.add-section {
  text-align: center;
  padding: 16px;
  border: 1px dashed #d9d9d9;
  border-radius: 8px;
  margin-bottom: 20px;
}

.add-section button {
  color: #1677ff;
}

.action-buttons {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
}

.history-section {
  margin-top: 24px;
}

.history-section h3 {
  margin-bottom: 16px;
  font-size: 16px;
}

.table-action-buttons {
  display: flex;
  justify-content: center;
  gap: 8px;
}

.cell-center {
  text-align: center;
  width: 100%;
}

:deep(.history-section .el-table__header .el-table__cell) {
  text-align: center !important;
}

:deep(.history-section .el-table th.el-table__cell) {
  text-align: center;
}
</style>
