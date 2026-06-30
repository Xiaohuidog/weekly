<template>
  <div class="view-report-page">
    <div class="page-header">
      <el-button type="text" @click="goBack">
        <el-icon><component :is="componentMap['ArrowLeft']" /></el-icon>
        返回
      </el-button>
      <h2>周报详情</h2>
    </div>

    <el-card v-if="report">
      <div class="report-header">
        <span class="week-label">{{ report.week_start_date }} - {{ report.week_end_date }}</span>
        <el-tag :type="report.status === 'submitted' ? 'success' : 'warning'">
          {{ report.status === 'submitted' ? '已提交' : '草稿' }}
        </el-tag>
      </div>

      <div v-if="report.submitted_at" class="submit-time">
        提交时间：{{ formatTime(report.submitted_at) }}
      </div>

      <div class="header-divider"></div>

      <div class="project-sections">
        <div v-for="firstLevel in hierarchicalItems" :key="firstLevel.name" class="first-level-section">
          <h3 class="first-level-title">{{ firstLevel.name }}</h3>
          <div class="second-level-list">
            <div v-for="(secondLevel, sIdx) in firstLevel.children" :key="secondLevel.name" class="second-level-section">
              <h4 v-if="secondLevel.name !== '__default__'" class="second-level-title">
                {{ sIdx + 1 }}. {{ secondLevel.name }}
              </h4>
              <div class="content-list">
                <div v-for="(item, idx) in secondLevel.items" :key="idx" class="content-item">
                  {{ formatItem(item.content, idx) }}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { ref, markRaw, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { ArrowLeft } from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';
import { reportAPI, isAuthError } from '../../api';

const router = useRouter();
const route = useRoute();

const componentMap = {
  ArrowLeft: markRaw(ArrowLeft)
};

const report = ref(null);
const hierarchicalItems = ref([]);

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

function formatItem(content, idx) {
  if (!content) return '';
  const trimmed = content.trim();
  const noNumbering = trimmed.replace(/^(\d+[\.、]|[①-⑩]|[\(\（]\d+[\)\）])\s?/, '');
  return `${idx + 1}. ${noNumbering}`;
}

function goBack() {
  router.push('/');
}

function buildHierarchy(items) {
  // 先按 (一级项目名 -> 二级项目名) 分组
  const map = {};
  items.forEach(item => {
    const firstLevel = item.parent_name || item.project_name;
    const secondLevel = item.parent_name ? item.project_name : '__default__';

    if (!map[firstLevel]) map[firstLevel] = {};
    if (!map[firstLevel][secondLevel]) map[firstLevel][secondLevel] = [];
    map[firstLevel][secondLevel].push(item);
  });

  // 转成数组，保留顺序：按一级项目首次出现的顺序
  const firstLevelOrder = [];
  const seenFirst = new Set();
  items.forEach(item => {
    const firstLevel = item.parent_name || item.project_name;
    if (!seenFirst.has(firstLevel)) {
      seenFirst.add(firstLevel);
      firstLevelOrder.push(firstLevel);
    }
  });

  return firstLevelOrder.map(name => {
    const childrenObj = map[name];
    // 二级项目也按首次出现顺序排序
    const order = [];
    const seen = new Set();
    items.forEach(item => {
      const first = item.parent_name || item.project_name;
      if (first !== name) return;
      const second = item.parent_name ? item.project_name : '__default__';
      if (!seen.has(second)) {
        seen.add(second);
        order.push(second);
      }
    });

    const children = order.map(sec => ({
      name: sec,
      items: childrenObj[sec]
    }));

    return { name, children };
  });
}

async function loadReport() {
  const id = route.params.id;
  try {
    const response = await reportAPI.getById(id);
    report.value = response.data.report;
    hierarchicalItems.value = buildHierarchy(response.data.items);
  } catch (e) {
    if (isAuthError(e)) return;
    ElMessage.error('加载周报失败');
    router.push('/');
  }
}

onMounted(() => {
  loadReport();
});
</script>

<style scoped>
.view-report-page {
  width: 100%;
  max-width: 100%;
}

.page-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 20px;
}

.page-header h2 {
  margin: 0;
  font-size: 20px;
}

.report-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.week-label {
  font-size: 16px;
  font-weight: 600;
}

.submit-time {
  color: #999;
  font-size: 12px;
  margin-bottom: 20px;
}

.header-divider {
  height: 1px;
  background-color: #e8e8e8;
  margin: 0 0 20px 0;
}

.project-sections {
  margin-top: 20px;
}

.first-level-section {
  margin-bottom: 28px;
}

.first-level-title {
  margin: 0 0 14px 0;
  font-size: 17px;
  font-weight: 600;
  color: #1f2937;
}

.second-level-list {
  margin-left: 4px;
}

.second-level-section {
  margin-bottom: 16px;
}

.second-level-title {
  margin: 0 0 6px 0;
  font-size: 15px;
  font-weight: 600;
  color: #374151;
}

.content-list {
  margin: 0 0 0 8px;
  padding-left: 12px;
}

.content-item {
  margin-bottom: 6px;
  line-height: 1.8;
  color: #4b5563;
  font-size: 14px;
}
</style>
