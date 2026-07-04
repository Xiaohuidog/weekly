<template>
  <div class="summary-page">
    <div class="page-header">
      <h2>周报汇总</h2>
    </div>

    <el-card>
      <div class="week-selector">
        <span>工作周：</span>
        <el-select v-model="selectedWeek" @change="loadSummary">
          <el-option v-for="week in weekOptions" :key="week.value" :label="week.label" :value="week.value" />
        </el-select>
        <el-button type="primary" @click="handleReset">周报汇总</el-button>
      </div>

      <div class="submit-status">
        <span>提交情况：</span>
        <el-tag type="success">{{ summary.submittedCount }}/{{ summary.totalCount }} 人已提交</el-tag>
        <el-button type="text" @click="toggleDetail">查看详情</el-button>

        <div v-if="showSubmitDetail" class="submit-detail">
          <div class="submitted-list">
            <span class="title">已提交：</span>
            <el-tag v-for="user in summary.submittedUsers" :key="user.id" type="success">
              {{ user.display_name }}
            </el-tag>
          </div>
          <div class="unsubmitted-list">
            <span class="title">未提交：</span>
            <el-tag v-for="user in summary.unsubmittedUsers" :key="user.id" type="warning">
              {{ user.display_name }}
            </el-tag>
          </div>
        </div>
      </div>

      <div class="toolbar">
        <span>AI 工具栏：</span>
        <el-button type="warning" @click="collapseReport" :loading="collapsing" style="width: 110px; background-color: #8b5e34; border-color: #8b5e34;">周报折叠</el-button>
        <el-button type="primary" @click="standardizeReport" :loading="standardizing" style="width: 110px;">规范排版</el-button>
        <el-button type="warning" @click="removeAI" :loading="deaiing" style="width: 110px; background-color: #8b5cf6; border-color: #8b5cf6;">去AI味</el-button>
        <el-button type="warning" @click="checkErrors" :loading="checking" style="width: 110px;">全文校对</el-button>
      </div>

      <div class="title-section">
        <span>周报标题：</span>
        <el-input v-model="reportTitle" placeholder="请输入周报标题" style="width: 1000px;" />
        <el-tag v-if="summary.hasFinalContent" type="warning" size="small">已编辑</el-tag>
      </div>

      <div class="content-section">
        <el-input
          v-model="reportContent"
          type="textarea"
          :autosize="{ minRows: 20, maxRows: 60 }"
          placeholder="一站式项目&#10;&#10;  产品设计&#10;    1. 内容&#10;    2. 内容"
          class="report-textarea"
        />
      </div>

      <div class="action-buttons">
        <el-button type="success" @click="saveAll">完成编辑</el-button>
        <el-button type="primary" @click="exportWord" :loading="exportingWord">导出Word</el-button>
        <el-button type="danger" @click="exportPDF" :loading="exportingPDF">导出PDF</el-button>
      </div>
    </el-card>

    <el-dialog
      v-model="standardizeDialogVisible"
      title="AI规范处理结果"
      width="1000px"
      :close-on-click-modal="false"
    >
      <div class="dialog-section">
        <div class="dialog-label">
          <el-icon color="#409eff"><component :is="DocumentCheckedIcon" /></el-icon>
          <span>排版规范检查报告：</span>
        </div>
        <div class="dialog-content check-report">
          {{ standardizeCheckReport || '（无）' }}
        </div>
      </div>
      <div class="dialog-section">
        <div class="dialog-label">
          <el-icon color="#67c23a"><component :is="EditIcon" /></el-icon>
          <span>规范后的内容预览（将替换当前编辑器内容）：</span>
        </div>
        <div class="dialog-content preview-box">
          <pre>{{ standardizePreview }}</pre>
        </div>
      </div>
      <template #footer>
        <el-button type="primary" @click="applyStandardize">确认修改</el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="checkDialogVisible"
      title="AI查错结果"
      width="1000px"
    >
      <div class="dialog-section">
        <div class="dialog-label">
          <el-icon color="#e6a23c"><component :is="WarningIcon" /></el-icon>
          <span>{{ checkSummary || '检查结果：' }}</span>
        </div>
      </div>
      <div v-if="checkIssues && checkIssues.length > 0" class="dialog-section">
        <el-table :data="checkIssues" size="small" border stripe>
          <el-table-column prop="type" label="类型" width="120px" />
          <el-table-column prop="location" label="位置" width="140px" />
          <el-table-column prop="original" label="原文" show-overflow-tooltip />
          <el-table-column prop="suggestion" label="建议" show-overflow-tooltip />
        </el-table>
      </div>
      <template #footer>
        <el-button type="primary" @click="applyCheckFix">确认修复</el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="deaiDialogVisible"
      title="去AI味处理结果"
      width="1000px"
      :close-on-click-modal="false"
    >
      <div class="dialog-section">
        <div class="dialog-label">
          <el-icon color="#909399"><component :is="EditIcon" /></el-icon>
          <span>处理后的内容预览（将替换当前编辑器内容）：</span>
        </div>
        <div class="dialog-content preview-box">
          <pre>{{ deaiPreview }}</pre>
        </div>
      </div>
      <template #footer>
        <el-button type="primary" @click="applyDeAI">确认修改</el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="aiLoadingVisible"
      width="420px"
      :close-on-click-modal="false"
      :close-on-press-escape="false"
      :show-close="false"
      title="AI处理中..."
    >
      <div class="ai-loading-content">
        <el-icon :size="48" color="#409eff" class="ai-loading-spinner"><component :is="LoadingIcon" /></el-icon>
        <div class="ai-loading-text">{{ aiLoadingText }}</div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted, markRaw } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { DocumentChecked, Edit, Warning, Loading } from '@element-plus/icons-vue';
import { summaryAPI, aiAPI } from '../../api';
import { getWeekOptions } from '../../utils/week';

const DocumentCheckedIcon = markRaw(DocumentChecked);
const EditIcon = markRaw(Edit);
const WarningIcon = markRaw(Warning);
const LoadingIcon = markRaw(Loading);

const weekOptions = ref([]);
const selectedWeek = ref('');
const reportTitle = ref('');
const reportContent = ref('');
const summary = ref({
  submittedCount: 0,
  totalCount: 0,
  submittedUsers: [],
  unsubmittedUsers: [],
  projects: [],
  hasFinalContent: false,
  title: ''
});
const showSubmitDetail = ref(false);

const standardizing = ref(false);
const collapsing = ref(false);
const checking = ref(false);
const deaiing = ref(false);
const deaiDialogVisible = ref(false);
const deaiPreview = ref('');
const aiLoadingVisible = ref(false);
const aiLoadingText = ref('');

const standardizeDialogVisible = ref(false);
const standardizeCheckReport = ref('');
const standardizePreview = ref('');

const aiProcessedFlag = ref(false);

const checkDialogVisible = ref(false);
const checkSummary = ref('');
const checkIssues = ref([]);
const checkFixes = ref([]);
const checkFixedText = ref('');

function getAISourceLabel(source) {
  if (source === 'llm') return 'LLM';
  if (source === 'local_fallback') return '本地兜底';
  if (source === 'local_rule') return '本地规则';
  return '';
}
const exportingWord = ref(false);
const exportingPDF = ref(false);

function cleanContentForDisplay(content) {
  if (!content) return '';
  let text = String(content);
  // 去除常见编号前缀：1. / 1、 / 1, / 1.1. / 1,1, / 1-1 / (1) / ①
  text = text.replace(/^\s*(?:[\(（]\d+[\)\）]|\d+(?:[.、,]\d+)*[.、,]?)\s+/, '');
  text = text.replace(/^\s*[①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮]\s*/, '');
  text = text.replace(/^\s*[-•·●○★▪◆◇□■▲△▽▼]\s+/, '');
  text = text.replace(/^\s*\d+[.、\s]+/, '');
  // 去除「产品设计1,」「产品设计2.」「产品设计3、」等用户手写的中文项目混合编号
  text = text.replace(/^\s*产品设计\s*\d+\s*[,、.、]\s*/, '');
  text = text.replace(/^\s*产品设计\s*\d*\s*/, '');
  return text.trim();
}

function projectsToText(projects) {
  if (!projects || projects.length === 0) return '';
  const lines = [];
  for (let i = 0; i < projects.length; i++) {
    const p = projects[i];
    lines.push(p.name || '');
    lines.push('');
    if (p.items) {
      for (let j = 0; j < p.items.length; j++) {
        const cat = p.items[j];
        lines.push('  ' + (cat.name || ''));
        if (cat.items) {
          for (let k = 0; k < cat.items.length; k++) {
            const c = cat.items[k];
            let content = cleanContentForDisplay(c.content);
            lines.push('    ' + (k + 1) + '. ' + content);
          }
        }
        lines.push('');
      }
    }
    lines.push('');
  }
  return lines.join('\n');
}

async function loadSummary() {
  try {
    const response = await summaryAPI.get({ week_start_date: selectedWeek.value });
    summary.value = response.data;
    if (response.data.title) {
      reportTitle.value = response.data.title;
    } else {
      const startParts = response.data.weekStart.split('.');
      const endParts = response.data.weekEnd.split('.');
      const startDate = parseInt(startParts[0]) + '.' + parseInt(startParts[1]);
      const endDate = parseInt(endParts[0]) + '.' + parseInt(endParts[1]);
      reportTitle.value = '项目工作周报(' + startDate + '-' + endDate + ')';
    }
    reportContent.value = projectsToText(response.data.projects);
  } catch (e) {
    ElMessage.error('加载汇总数据失败');
  }
}

async function handleReset() {
  if (summary.value.hasFinalContent) {
    try {
      await ElMessageBox.confirm('重新汇总将覆盖现有周报内容，是否继续？', '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      });
    } catch (e) {
      return;
    }
  }
  try {
    await summaryAPI.reset({ week_start_date: selectedWeek.value });
    loadSummary();
    ElMessage.success('已重置为原始汇总内容');
  } catch (e) {
    ElMessage.error('重置失败');
  }
}

async function saveAll() {
  if (!reportContent.value.trim()) {
    ElMessage.warning('内容不能为空');
    return;
  }
  try {
    await summaryAPI.save({
      week_start_date: selectedWeek.value,
      content: JSON.stringify(summary.value.projects),
      final_content: reportContent.value,
      processed_by_ai: aiProcessedFlag.value,
      checked_by_ai: false,
      title: reportTitle.value
    });
    aiProcessedFlag.value = false;
    summary.value.hasFinalContent = true;
    ElMessage.success('保存成功');
  } catch (e) {
    ElMessage.error('保存失败');
  }
}

async function saveCurrentContentBeforeExport() {
  if (!reportContent.value.trim()) {
    ElMessage.warning('本周还未有周报内容');
    return false;
  }

  try {
    await summaryAPI.save({
      week_start_date: selectedWeek.value,
      content: JSON.stringify(summary.value.projects),
      final_content: reportContent.value,
      processed_by_ai: aiProcessedFlag.value,
      checked_by_ai: false,
      title: reportTitle.value
    });
    aiProcessedFlag.value = false;
    summary.value.hasFinalContent = true;
    return true;
  } catch (e) {
    ElMessage.error('保存失败，暂不能导出');
    return false;
  }
}

function toggleDetail() {
  showSubmitDetail.value = !showSubmitDetail.value;
}

async function collapseReport() {
  if (!reportContent.value.trim()) {
    ElMessage.warning('暂无内容可处理');
    return;
  }
  collapsing.value = true;
  aiLoadingText.value = '正在智能折叠周报内容，请稍后…';
  aiLoadingVisible.value = true;
  try {
    const response = await aiAPI.collapse({
      content: reportContent.value
    });
    const result = response.data.result;
    if (result && String(result).trim()) {
      reportContent.value = String(result).trim();
      aiProcessedFlag.value = true;
      const sourceLabel = getAISourceLabel(response.data.source);
      ElMessage.success(sourceLabel ? `周报折叠完成（${sourceLabel}）` : '周报折叠完成');
    } else {
      ElMessage.warning('折叠结果为空');
    }
  } catch (e) {
    ElMessage.error('周报折叠失败，请稍后重试');
  } finally {
    collapsing.value = false;
    aiLoadingVisible.value = false;
  }
}

async function standardizeReport() {
  if (!reportContent.value.trim()) {
    ElMessage.warning('暂无内容可处理');
    return;
  }
  standardizing.value = true;
  aiLoadingText.value = '正在智能处理周报内容，请稍后…';
  aiLoadingVisible.value = true;
  try {
    const response = await aiAPI.standardize({
      summaryData: {
        weekStart: summary.value.weekStart,
        weekEnd: summary.value.weekEnd,
        projects: summary.value.projects,
        currentText: reportContent.value
      }
    });
    const result = response.data.result;
    const checkReport = result.checkReport || '';
    const standardizedText = result.standardizedText || '';

    if (!standardizedText.trim()) {
      ElMessage.warning('AI返回的规范内容为空');
      return;
    }

    standardizeCheckReport.value = checkReport;
    standardizePreview.value = standardizedText;
    standardizeDialogVisible.value = true;
    const sourceLabel = getAISourceLabel(result.source);
    ElMessage.success(sourceLabel ? `规范处理完成（${sourceLabel}）` : '规范处理完成');
  } catch (e) {
    ElMessage.error('AI规范处理失败，请稍后重试');
  } finally {
    standardizing.value = false;
    aiLoadingVisible.value = false;
  }
}

function applyStandardize() {
  if (standardizePreview.value.trim()) {
    reportContent.value = standardizePreview.value;
    aiProcessedFlag.value = true;
    standardizeDialogVisible.value = false;
    ElMessage.success('已应用规范内容');
  }
}

async function checkErrors() {
  if (!reportContent.value.trim()) {
    ElMessage.warning('暂无内容可检查');
    return;
  }
  checking.value = true;
  aiLoadingText.value = '正在智能处理周报内容，请稍后…';
  aiLoadingVisible.value = true;
  try {
    const response = await aiAPI.check({
      content: reportContent.value
    });
    const result = response.data.result;

    const issues = Array.isArray(result.issues) ? result.issues : [];
    const summary_ = result.summary || '';
    checkFixes.value = Array.isArray(result.fixes) ? result.fixes : [];
    checkFixedText.value = result.standardizedText && String(result.standardizedText).trim() ? String(result.standardizedText).trim() : '';

    if (result.hasIssues === false || (issues.length === 0 && /未发现|没有问题|没问题/.test(summary_))) {
      checkSummary.value = '未发现明显问题';
      checkIssues.value = [];
    } else {
      checkSummary.value = summary_ || `发现 ${issues.length} 处问题`;
      checkIssues.value = issues;
    }
    checkDialogVisible.value = true;
    const sourceLabel = getAISourceLabel(result.source);
    ElMessage.success(sourceLabel ? `查错完成（${sourceLabel}）` : '查错完成');
  } catch (e) {
    ElMessage.error('AI查错失败，请稍后重试');
  } finally {
    checking.value = false;
    aiLoadingVisible.value = false;
  }
}

function applyCheckFix() {
  // 1) 优先使用 AI 直接返回的修复后全文
  if (checkFixedText.value) {
    reportContent.value = checkFixedText.value;
    aiProcessedFlag.value = true;
    checkDialogVisible.value = false;
    ElMessage.success('已应用全文校对结果');
    return;
  }

  // 2) 否则按 fixes 规则逐条替换
  const fixes = Array.isArray(checkFixes.value) ? checkFixes.value : [];
  if (fixes.length === 0) {
    checkDialogVisible.value = false;
    return;
  }
  let text = reportContent.value;
  let applied = 0;
  for (const fix of fixes) {
    if (!fix || !fix.from) continue;
    if (text.indexOf(fix.from) === -1) continue;
    text = text.split(fix.from).join(fix.to || '');
    applied++;
  }
  if (applied > 0) {
    reportContent.value = text;
    aiProcessedFlag.value = true;
    ElMessage.success(`已应用 ${applied} 处修复`);
  } else {
    ElMessage.info('当前文本中未找到需要替换的片段');
  }
  checkDialogVisible.value = false;
}

async function removeAI() {
  if (!reportContent.value.trim()) {
    ElMessage.warning('暂无内容可处理');
    return;
  }
  deaiing.value = true;
  aiLoadingText.value = '正在智能处理周报内容，请稍后…';
  aiLoadingVisible.value = true;
  try {
    const response = await aiAPI.deai({
      content: reportContent.value
    });
    const result = response.data.result;
    if (result && result.trim()) {
      deaiPreview.value = result;
      deaiDialogVisible.value = true;
      const sourceLabel = getAISourceLabel(response.data.source);
      ElMessage.success(sourceLabel ? `去AI味处理完成（${sourceLabel}）` : '去AI味处理完成');
    } else {
      ElMessage.warning('处理结果为空');
    }
  } catch (e) {
    ElMessage.error('去AI味处理失败，请稍后重试');
  } finally {
    deaiing.value = false;
    aiLoadingVisible.value = false;
  }
}

function applyDeAI() {
  reportContent.value = deaiPreview.value;
  deaiDialogVisible.value = false;
  ElMessage.success('去AI味处理完成');
}

async function exportWord() {
  if (exportingWord.value) {
    return;
  }
  exportingWord.value = true;
  const saved = await saveCurrentContentBeforeExport();
  if (!saved) {
    exportingWord.value = false;
    return;
  }
  const filename = reportTitle.value.trim() || '项目工作周报';
  const weekValue = selectedWeek.value;
  const token = localStorage.getItem('token');
  const url = '/api/export/word?week_start_date=' + weekValue + '&title=' + encodeURIComponent(filename) + '&t=' + Date.now();

  fetch(url, {
    headers: { Authorization: 'Bearer ' + token }
  })
    .then(function (response) {
      return response.json();
    })
    .then(function (data) {
      if (data.success) {
        const binaryString = atob(data.content);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = data.filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(function () {
          URL.revokeObjectURL(blobUrl);
          document.body.removeChild(a);
        }, 500);
        ElMessage.success('导出Word成功');
      } else {
        ElMessage.error(data.error || '导出失败');
      }
    })
    .catch(function (error) {
      console.error('Export error:', error);
      ElMessage.error('导出失败');
    })
    .finally(function () {
      exportingWord.value = false;
    });
}

async function exportPDF() {
  if (exportingPDF.value) {
    return;
  }
  exportingPDF.value = true;
  const saved = await saveCurrentContentBeforeExport();
  if (!saved) {
    exportingPDF.value = false;
    return;
  }
  const filename = reportTitle.value.trim() || '项目工作周报';
  try {
    const token = localStorage.getItem('token');
    const url = '/api/export/pdf?week_start_date=' + selectedWeek.value + '&title=' + encodeURIComponent(filename) + '&t=' + Date.now();

    const xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.setRequestHeader('Authorization', 'Bearer ' + token);
    xhr.responseType = 'blob';

    xhr.onload = function () {
      if (xhr.status === 200) {
        const blob = xhr.response;
        const link = document.createElement('a');
        link.href = window.URL.createObjectURL(blob);
        link.download = filename + '.pdf';
        document.body.appendChild(link);
        link.click();
        setTimeout(function () {
          window.URL.revokeObjectURL(link.href);
          document.body.removeChild(link);
        }, 500);
        ElMessage.success('导出PDF成功');
      } else {
        ElMessage.error('导出失败');
      }
      exportingPDF.value = false;
    };

    xhr.onerror = function () {
      ElMessage.error('导出失败');
      exportingPDF.value = false;
    };

    xhr.send();
  } catch (e) {
    ElMessage.error('导出PDF失败');
    console.error('Export error:', e);
    exportingPDF.value = false;
  }
}

onMounted(function () {
  weekOptions.value = getWeekOptions();
  selectedWeek.value = weekOptions.value[0] ? weekOptions.value[0].value : '';
  loadSummary();
});
</script>

<style scoped>
.summary-page {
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
  margin-bottom: 20px;
  white-space: nowrap;
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  padding: 12px 16px;
  background: #f5f7fa;
  border-radius: 8px;
}

.title-section {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.submit-status {
  margin-bottom: 20px;
  padding: 16px;
  background: #f5f7fa;
  border-radius: 8px;
}

.submit-detail {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid #e8e8e8;
}

.submitted-list,
.unsubmitted-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.title {
  font-weight: 600;
  color: #666;
  margin-right: 8px;
}

.content-section {
  margin-bottom: 20px;
}

.report-textarea :deep(.el-textarea__inner) {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  font-size: 15px;
  line-height: 1.8;
  padding: 20px;
  white-space: pre-wrap;
  word-break: break-word;
  overflow-wrap: normal;
}

.action-buttons {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
}

.dialog-section {
  margin-bottom: 16px;
}

.dialog-section:last-child {
  margin-bottom: 0;
}

.dialog-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 8px;
  font-size: 14px;
}

.dialog-content {
  font-size: 14px;
  color: #606266;
  line-height: 1.7;
}

.check-report {
  background: #ecf5ff;
  border: 1px solid #d9ecff;
  border-radius: 6px;
  padding: 12px 16px;
  white-space: pre-wrap;
  word-break: break-word;
}

.preview-box {
  background: #f5f7fa;
  border: 1px solid #e4e7ed;
  border-radius: 6px;
  max-height: 280px;
  overflow: auto;
}

.preview-box pre {
  margin: 0;
  padding: 16px;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  font-size: 14px;
  line-height: 1.8;
  white-space: pre-wrap;
  word-break: break-word;
  color: #303133;
}

.ai-loading-content {
  padding: 20px 12px;
  text-align: center;
}

.ai-loading-spinner {
  margin-bottom: 16px;
  display: inline-flex;
  animation: ai-spin 1s linear infinite;
}

.ai-loading-text {
  font-size: 15px;
  color: #606266;
}

@keyframes ai-spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
</style>
