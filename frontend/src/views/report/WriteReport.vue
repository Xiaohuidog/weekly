<template>
  <div class="write-report-page">
    <div class="page-header">
      <h2>写周报</h2>
    </div>
    
    <el-card>
      <div class="week-selector">
        <span>工作周：</span>
        <el-select v-model="selectedWeek" class="week-select">
          <el-option v-for="week in weekOptions" :key="week.value" :label="week.label" :value="week.value" />
        </el-select>
      </div>
      
      <div class="project-sections">
        <div v-for="(section, idx) in reportSections" :key="idx" class="project-section">
          <div class="section-header">
            <div class="project-select-wrapper">
              <el-select 
                v-model="section.projectId" 
                class="project-select" 
                filterable 
                default-first-option
                placeholder="选择项目"
              >
                <el-option 
                  v-for="p in allProjects" 
                  :key="p.id" 
                  :label="p.name" 
                  :value="p.id" 
                />
              </el-select>
              <el-button 
                type="text" 
                @click="openCreateProjectModal(idx)" 
                class="add-project-btn"
                title="快速创建项目"
              >
                <el-icon><component :is="componentMap['Plus']" /></el-icon>
              </el-button>
            </div>
            <el-button v-if="reportSections.length > 1" type="text" @click="removeSection(idx)" class="remove-section-btn">
              <el-icon><component :is="componentMap['Delete']" /></el-icon>
            </el-button>
          </div>
          
          <el-input 
            v-model="section.content" 
            type="textarea" 
            :placeholder="`请输入项目 ${allProjects.find(p => p.id === section.projectId)?.name || '工作'} 的完成内容，多条内容可换行输入...`"
            :rows="6"
            :disabled="polishing"
            class="content-textarea"
          />
        </div>
      </div>
      
      <div class="add-section-btn">
        <el-button type="dashed" @click="addSection">
          <el-icon><component :is="componentMap['Plus']" /></el-icon>
          添加项目
        </el-button>
      </div>
      
      <div class="action-buttons">
        <el-button type="primary" @click="polishReport" :loading="polishing" style="width: 120px;">AI润色</el-button>
        <el-button type="success" @click="submitReport" :loading="submitting" style="width: 120px;">提交周报</el-button>
      </div>
    </el-card>
    
    <el-dialog title="快速创建项目" v-model="createProjectModalVisible" width="400px">
      <el-form :model="newProjectForm" label-width="80px">
        <el-form-item label="项目名称" prop="name">
          <el-input v-model="newProjectForm.name" placeholder="请输入项目名称" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createProjectModalVisible = false">取消</el-button>
        <el-button type="primary" @click="saveNewProject">确定</el-button>
      </template>
    </el-dialog>
    
    <el-dialog v-model="polishing" width="480px" :close-on-click-modal="false" :close-on-press-escape="false" :show-close="false" title="AI正在处理...">
      <div class="polishing-content">
        <div class="polishing-spinner">
          <el-icon :size="48" color="#409eff"><Loading /></el-icon>
        </div>
        <div class="polishing-text">{{ polishingText }}</div>
      </div>
    </el-dialog>
    
    <el-dialog 
      v-model="previewVisible" 
      title="AI润色结果预览" 
      width="1000px"
      :close-on-click-modal="false"
    >
      <div class="preview-container">
        <div class="preview-panel">
          <div class="panel-header">
            <el-icon color="#606266"><component :is="componentMap['FileText']" /></el-icon>
            <span>原文内容</span>
          </div>
          <div class="panel-content">
            <pre>{{ originalContent }}</pre>
          </div>
        </div>
        <div class="preview-divider">→</div>
        <div class="preview-panel">
          <div class="panel-header">
            <el-icon color="#409eff"><component :is="componentMap['Sparkles']" /></el-icon>
            <span>润色后内容</span>
            <el-tag size="small" type="primary">{{ currentModeText }}</el-tag>
          </div>
          <div class="panel-content">
            <pre>{{ polishedContent }}</pre>
          </div>
        </div>
      </div>
      <template #footer>
        <el-button type="primary" :loading="polishing" :disabled="polishing || !polishedResult" @click="applyPolish">应用润色</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>import { ref, markRaw, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { Plus, Delete, Loading, Document, Edit } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { reportAPI, projectAPI, aiAPI } from '../../api';
import { getWeekOptions } from '../../utils/week';
const route = useRoute();
const componentMap = {
  Plus: markRaw(Plus),
  Delete: markRaw(Delete),
  Loading: markRaw(Loading),
  FileText: markRaw(Document),
  Sparkles: markRaw(Edit)
};
const weekOptions = ref([]);
const selectedWeek = ref('');
const reportSections = ref([]);
const allProjects = ref([]);
const polishing = ref(false);
const polishingText = ref('正在智能润色您的周报内容，请稍候...');
const submitting = ref(false);
const createProjectModalVisible = ref(false);
const newProjectForm = ref({ name: '' });
const currentSectionIdx = ref(0);
const previewVisible = ref(false);
const originalContent = ref('');
const polishedContent = ref('');
const polishedResult = ref(null);
const currentModeText = ref('智能处理');

async function loadProjects() {
 try {
 const response = await projectAPI.getAll();
 allProjects.value = flattenProjects(response.data.projects);
 }
 catch (e) {
 console.error(e);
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
function openCreateProjectModal(idx) {
 currentSectionIdx.value = idx;
 newProjectForm.value = { name: '' };
 createProjectModalVisible.value = true;
}
async function saveNewProject() {
 const name = newProjectForm.value.name.trim();
 if (!name) {
 ElMessage.warning('请输入项目名称');
 return;
 }
 try {
 const response = await projectAPI.create({ name });
 const newProject = { id: response.data.id, name };
 allProjects.value.push(newProject);
 reportSections.value[currentSectionIdx.value].projectId = newProject.id;
 createProjectModalVisible.value = false;
 ElMessage.success(`项目 "${name}" 创建成功`);
 }
 catch (e) {
 ElMessage.error(e.response?.data?.error || '创建项目失败');
 }
}
function addSection() {
 reportSections.value.push({
 projectId: allProjects.value[0]?.id || '',
 content: ''
 });
}
function removeSection(idx) {
 if (reportSections.value.length > 1) {
 reportSections.value.splice(idx, 1);
 }
}
async function saveDraft() {
 await saveReport('draft');
}
async function submitReport() {
 const reports = (await reportAPI.getMy()).data.reports;
 const existingReport = reports.find(r => r.week_start_date === selectedWeek.value && r.status === 'submitted');
 
 if (existingReport) {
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
 const content = section.content.trim();
 if (content && section.projectId) {
 content.split('\n').filter(line => line.trim()).forEach(line => {
 items.push({
 project_id: section.projectId,
 content: line.trim()
 });
 });
 }
 });
 if (items.length === 0) {
 ElMessage.warning('请填写工作内容');
 return;
 }
 submitting.value = true;
 try {
 await reportAPI.create({
 week_start_date: selectedWeek.value,
 items
 });
 if (action === 'submit') {
 const reports = (await reportAPI.getMy()).data.reports;
 const report = reports.find(r => r.week_start_date === selectedWeek.value);
 if (report) {
 await reportAPI.submit(report.id);
 }
 ElMessage.success('周报提交成功');
 }
 else {
 ElMessage.success('草稿保存成功');
 }
 reportSections.value = [{ projectId: allProjects.value[0]?.id || '', content: '' }];
 }
 catch (e) {
 ElMessage.error(action === 'submit' ? '提交失败' : '保存失败');
 }
 finally {
 submitting.value = false;
 }
}
function removeNumbering(text) {
  if (!text) return text;
  let cleaned = text.trim();
  // 循环去除所有形式的前置编号：1. / 1.1. / 1) / (1) / ① / - / • / ● / * 等
  const patterns = [
    /^[\u2460-\u24FF]\s*/,
    /^\d+([.、．]\d*)*[.、．)\]]?\s*/,
    /^\d+[.、．]\s*/,
    /^\d+\)\s*/,
    /^[\(\（]\d+[\)\）]\s*/,
    /^[-•●◆■]\s*/,
    /^\*\s*/
  ];
  let prev;
  do {
    prev = cleaned;
    for (const p of patterns) {
      const next = cleaned.replace(p, '');
      if (next !== cleaned) {
        cleaned = next.trim();
        break;
      }
    }
  } while (prev !== cleaned);
  return cleaned.trim();
}

function isCategoryTitle(text) {
  if (!text) return false;
  const pattern = /^\d+[.．、]\s*[一二三四五六七八九十]{1,2}[、．.].*。?$/;
  return pattern.test(text);
}

function addStandardNumbering(items) {
  return items.map((item, idx) => {
    return `${idx + 1}.${item}`;
  });
}

function ensureEndPeriod(text) {
  if (!text) return text;
  let trimmed = text.trim();
  if (/[。！？!?.]$/.test(trimmed)) {
    return trimmed;
  }
  trimmed = trimmed.replace(/[；;,，]$/, '。');
  if (!/[。！？!?.]$/.test(trimmed)) {
    trimmed = trimmed + '。';
  }
  return trimmed;
}

async function polishReport() {
 const hasContent = reportSections.value.some(s => s.content.trim());
 if (!hasContent) {
 ElMessage.warning('请先填写工作内容');
 return;
 }
 const reportData = {
 projects: reportSections.value.filter(s => s.content.trim()).map((section, idx) => ({
 projectName: allProjects.value.find(p => p.id === section.projectId)?.name || '未知项目',
 items: section.content.split('\n').filter(line => line.trim()).filter(line => !isCategoryTitle(line)).map(line => removeNumbering(line)),
 originalIndex: idx
 }))
 };
 originalContent.value = reportData.projects.map(p => `【${p.projectName}】\n${p.items.join('\n')}`).join('\n\n');
 polishedContent.value = 'AI 正在润色，请稍候…';
 currentModeText.value = '智能处理中';
 polishedResult.value = null;
 previewVisible.value = true;
 polishing.value = true;
 try {
 const response = await aiAPI.polishStream({ reportData }, (jsonText) => {
 const preview = renderPartialJSON(jsonText);
 if (preview) polishedContent.value = preview;
 });
 const result = response.data.result;
 if (result && result.projects && Array.isArray(result.projects)) {
 polishedResult.value = result;
 let polishedText = '';
 result.projects.forEach((project) => {
 if (project.items && Array.isArray(project.items)) {
 polishedText += `【${project.projectName}】\n${project.items.join('\n')}\n\n`;
 }
 });
 polishedContent.value = polishedText.trim();
 const itemCount = reportData.projects.reduce((sum, p) => sum + p.items.length, 0) || 1;
 const avgLen = originalContent.value.length / itemCount;
 currentModeText.value = itemCount >= 6 || avgLen > 80 ? '智能精简' : avgLen < 30 ? '智能拓写' : '智能优化';
 const sourceText = result.source === 'cache'
   ? '缓存命中'
   : result.source === 'llm_cache'
     ? 'AI润色完成（部分缓存）'
     : result.source === 'llm_fallback' || result.source === 'llm_cache_fallback'
       ? 'AI润色完成（部分本地兜底）'
       : result.source === 'local_fallback'
         ? '润色完成（本地兜底）'
     : result.source === 'llm'
       ? 'AI润色完成'
       : '润色完成（本地规则）';
 ElMessage.success(sourceText);
 } else {
 ElMessage.warning('AI 返回内容格式异常，请重试');
 }
 }
 catch (e) {
 polishedContent.value = 'AI 润色失败，请稍后重试。';
 ElMessage.error(e.message || 'AI润色失败，请稍后重试');
 }
 finally {
 polishing.value = false;
 }
}

function renderPartialJSON(jsonText) {
 if (!jsonText) return '';
 const start = jsonText.indexOf('{');
 if (start === -1) return '';
 const slice = jsonText.slice(start);
 let depth = 0;
 let completeIdx = -1;
 for (let i = 0; i < slice.length; i++) {
 if (slice[i] === '{') depth++;
 else if (slice[i] === '}') {
 depth--;
 if (depth === 0) { completeIdx = i; break; }
 }
 }
 const tryText = completeIdx > 0 ? slice.slice(0, completeIdx + 1) : slice;
 let parsed = null;
 try { parsed = JSON.parse(tryText); } catch (e) {
 const lastBrace = tryText.lastIndexOf('}]');
 if (lastBrace > 0) {
 try { parsed = JSON.parse(tryText.slice(0, lastBrace + 2) + '}'); } catch (e2) {}
 }
 }
 if (!parsed || !parsed.projects || !Array.isArray(parsed.projects)) return '';
 let output = '';
 for (const p of parsed.projects) {
 if (p.projectName) output += '【' + p.projectName + '】\n';
 if (p.items && Array.isArray(p.items)) {
 for (const item of p.items) {
 if (item && item.trim()) output += item.trim() + '\n';
 }
 }
 output += '\n';
 }
 return output.trim() || 'AI 正在润色，请稍候…';
}

function applyPolish() {
  if (polishedResult.value && polishedResult.value.projects && Array.isArray(polishedResult.value.projects)) {
    polishedResult.value.projects.forEach((project) => {
      // 优先使用后端回传的 originalIndex 精确映射到原始项目块；
      // 如后端未回传 originalIndex，则退回到基于项目名称匹配的方式。
      let targetSection = null;
      if (project.originalIndex !== undefined && project.originalIndex !== null
          && reportSections.value[project.originalIndex]) {
        targetSection = reportSections.value[project.originalIndex];
      }
      if (!targetSection) {
        targetSection = reportSections.value.find(s => {
          const projectName = allProjects.value.find(p => p.id === s.projectId)?.name || '未知项目';
          return projectName === project.projectName;
        });
      }
      if (targetSection && project.items && Array.isArray(project.items)) {
        const validItems = project.items
          .filter(item => item && item.trim())
          .map(item => ensureEndPeriod(item))
          .map(item => removeNumbering(item));
        const numberedItems = addStandardNumbering(validItems);
        targetSection.content = numberedItems.join('\n');
      }
    });
  }
  previewVisible.value = false;
  ElMessage.success('AI润色已应用');
}
onMounted(() => {
 weekOptions.value = getWeekOptions();
 const weekParam = route.query.week;
 if (weekParam && weekOptions.value.some(w => w.value === weekParam)) {
 selectedWeek.value = weekParam;
 } else {
 selectedWeek.value = weekOptions.value[0]?.value || '';
 }
 loadProjects().then(() => {
 reportSections.value = [{ projectId: allProjects.value[0]?.id || '', content: '' }];
 });
});
</script>

<style scoped>
.write-report-page {
  width: 100%;
  max-width: 100%;
}

.page-header {
  margin-bottom: 20px;
}

.page-header h2 {
  margin: 0;
  font-size: 20px;
}

.week-selector {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 24px;
}

.week-select {
  width: 280px;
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

.project-select-wrapper {
  display: flex;
  align-items: center;
  flex: 1;
  max-width: 350px;
}

.project-select {
  flex: 1;
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
}

.add-project-btn {
  border-top-left-radius: 0;
  border-bottom-left-radius: 0;
  border-left: none;
  padding: 0 12px;
}

.remove-section-btn {
  color: #ff4d4f;
}

.content-textarea {
  width: 100%;
}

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

.add-section-btn {
  text-align: center;
  padding: 16px;
  margin-bottom: 20px;
}

.action-buttons {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
}

.preview-container {
  display: flex;
  gap: 16px;
  height: 400px;
}

.preview-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  border: 1px solid #e8e8e8;
  border-radius: 8px;
  overflow: hidden;
}

.panel-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  background: #f5f7fa;
  border-bottom: 1px solid #e8e8e8;
  font-weight: 600;
}

.panel-content {
  flex: 1;
  padding: 16px;
  overflow: auto;
  background: #fff;
}

.panel-content pre {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  font-size: 14px;
  line-height: 1.8;
  white-space: pre-wrap;
  word-break: break-word;
  color: #303133;
}

.preview-divider {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  font-size: 24px;
  color: #c0c4cc;
}
</style>
