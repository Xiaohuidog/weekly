<template>
  <div class="stats-page">
    <div class="page-header">
      <h2>报表分析</h2>
      <div class="week-selector">
        <span>工作周：</span>
        <el-select v-model="selectedWeek" @change="loadStats">
          <el-option v-for="week in weekOptions" :key="week.value" :label="week.label" :value="week.value" />
        </el-select>
      </div>
    </div>
    
    <div class="stats-cards">
      <el-card class="stat-card">
        <div class="stat-value">{{ overview.submitRate }}%</div>
        <div class="stat-label">本周提交率</div>
        <div v-if="overview.lastWeekRate !== undefined" class="stat-change" :class="overview.submitRate >= overview.lastWeekRate ? 'up' : 'down'">
          {{ overview.submitRate >= overview.lastWeekRate ? '↑' : '↓' }} 
          {{ Math.abs(overview.submitRate - (overview.lastWeekRate || 0)) }}%
        </div>
      </el-card>
      
      <el-card class="stat-card">
        <div class="stat-value">{{ overview.totalCount }}</div>
        <div class="stat-label">团队总人数</div>
      </el-card>
      
      <el-card class="stat-card">
        <div class="stat-value submitted">{{ overview.submittedCount }}</div>
        <div class="stat-label">已提交人数</div>
      </el-card>
      
      <el-card class="stat-card">
        <div class="stat-value pending">{{ overview.unsubmittedCount }}</div>
        <div class="stat-label">未提交人数</div>
      </el-card>
    </div>
    
    <div class="chart-section">
      <el-card>
        <h3>项目活跃度 TOP5</h3>
        <div ref="projectChartRef" class="chart-container"></div>
      </el-card>
      
      <el-card>
        <h3>提交内容排行</h3>
        <div ref="personChartRef" class="chart-container"></div>
      </el-card>
      
      <el-card class="full-width">
        <h3>提交率趋势（近4周）</h3>
        <div ref="trendChartRef" class="chart-container"></div>
      </el-card>
    </div>
  </div>
</template>

<script setup>import { ref, onMounted, watch, nextTick } from 'vue';
import * as echarts from 'echarts';
import { statsAPI } from '../../api';
import { getWeekOptions } from '../../utils/week';
const weekOptions = ref([]);
const selectedWeek = ref('');
const overview = ref({
 submitRate: 0,
 totalCount: 0,
 submittedCount: 0,
 unsubmittedCount: 0,
 lastWeekRate: undefined
});
const projectStats = ref([]);
const personStats = ref([]);
const trendStats = ref([]);
const projectChartRef = ref(null);
const personChartRef = ref(null);
const trendChartRef = ref(null);
let projectChart = null;
let personChart = null;
let trendChart = null;
async function loadStats() {
 try {
 const overviewResponse = await statsAPI.overview({ week_start_date: selectedWeek.value });
 overview.value = overviewResponse.data;
 const projectResponse = await statsAPI.projects({ week_start_date: selectedWeek.value });
 projectStats.value = projectResponse.data.stats;
 const personResponse = await statsAPI.persons({ week_start_date: selectedWeek.value });
 personStats.value = personResponse.data.stats;
 const trendResponse = await statsAPI.trend();
 trendStats.value = trendResponse.data.trend;
 if (trendStats.value.length >= 2) {
 overview.value.lastWeekRate = trendStats.value[trendStats.value.length - 2]?.submitRate;
 }
 await nextTick();
 renderCharts();
 }
 catch (e) {
 console.error('加载统计数据失败', e);
 }
}
function renderCharts() {
 if (projectChartRef.value) {
 if (projectChart)
 projectChart.dispose();
 projectChart = echarts.init(projectChartRef.value);
 projectChart.setOption({
 tooltip: {
 trigger: 'axis',
 axisPointer: { type: 'shadow' }
 },
 grid: {
 left: '3%',
 right: '4%',
 bottom: '3%',
 containLabel: true
 },
 xAxis: {
 type: 'category',
 data: projectStats.value.map(item => item.name),
 axisLabel: {
 interval: 0,
 rotate: 30
 }
 },
 yAxis: { type: 'value' },
 series: [{
 type: 'bar',
 data: projectStats.value.map(item => item.count),
 itemStyle: {
 color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
 { offset: 0, color: '#1677ff' },
 { offset: 1, color: '#69c0ff' }
 ])
 }
 }]
 });
 }
 if (personChartRef.value) {
 if (personChart)
 personChart.dispose();
 personChart = echarts.init(personChartRef.value);
 personChart.setOption({
 tooltip: {
 trigger: 'axis',
 axisPointer: { type: 'shadow' }
 },
 grid: {
 left: '3%',
 right: '4%',
 bottom: '3%',
 containLabel: true
 },
 xAxis: {
 type: 'category',
 data: personStats.value.map(item => item.display_name),
 axisLabel: {
 interval: 0,
 rotate: 30
 }
 },
 yAxis: { type: 'value' },
 series: [{
 type: 'bar',
 data: personStats.value.map(item => item.count),
 itemStyle: {
 color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
 { offset: 0, color: '#52c41a' },
 { offset: 1, color: '#95de64' }
 ])
 }
 }]
 });
 }
 if (trendChartRef.value) {
 if (trendChart)
 trendChart.dispose();
 trendChart = echarts.init(trendChartRef.value);
 trendChart.setOption({
 tooltip: {
 trigger: 'axis'
 },
 grid: {
 left: '3%',
 right: '4%',
 bottom: '3%',
 containLabel: true
 },
 xAxis: {
 type: 'category',
 boundaryGap: false,
 data: trendStats.value.map(item => item.weekLabel)
 },
 yAxis: {
 type: 'value',
 min: 0,
 max: 100,
 axisLabel: {
 formatter: '{value}%'
 }
 },
 series: [{
 type: 'line',
 smooth: true,
 data: trendStats.value.map(item => item.submitRate),
 lineStyle: {
 color: '#1677ff',
 width: 3
 },
 areaStyle: {
 color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
 { offset: 0, color: 'rgba(22, 119, 255, 0.3)' },
 { offset: 1, color: 'rgba(22, 119, 255, 0.05)' }
 ])
 },
 symbol: 'circle',
 symbolSize: 8
 }]
 });
 }
}
function handleResize() {
 renderCharts();
}
onMounted(() => {
 weekOptions.value = getWeekOptions();
 selectedWeek.value = weekOptions.value[0]?.value || '';
 loadStats();
 window.addEventListener('resize', handleResize);
});
</script>

<style scoped>
.stats-page {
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

.week-selector {
  display: flex;
  align-items: center;
  gap: 16px;
  white-space: nowrap;
}

.week-selector :deep(.el-select) {
  min-width: 280px;
}

.stats-cards {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 24px;
  margin-bottom: 28px;
}

.stat-card {
  text-align: center;
  padding: 28px 20px;
}

.stat-value {
  font-size: 36px;
  font-weight: 600;
  color: #1677ff;
  margin-bottom: 8px;
}

.stat-value.submitted {
  color: #52c41a;
}

.stat-value.pending {
  color: #faad14;
}

.stat-label {
  font-size: 14px;
  color: #666;
}

.stat-change {
  margin-top: 8px;
  font-size: 12px;
}

.stat-change.up {
  color: #52c41a;
}

.stat-change.down {
  color: #ff4d4f;
}

.chart-section {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 24px;
}

.chart-section .full-width {
  grid-column: span 2;
}

.chart-section > el-card {
  padding: 24px;
}

.chart-section h3 {
  margin: 0 0 16px 0;
  font-size: 16px;
}

.chart-container {
  height: 350px;
  width: 100%;
}

@media (max-width: 900px) {
  .stats-cards {
    grid-template-columns: repeat(2, 1fr);
  }
  
  .chart-section {
    grid-template-columns: 1fr;
  }
  
  .chart-section .full-width {
    grid-column: span 1;
  }
}
</style>