const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const testResults = [];
let passed = 0;
let failed = 0;
let authToken = '';

function test(name, callback) {
  console.log(`\n=== 测试: ${name} ===`);
  try {
    const result = callback();
    if (result.pass) {
      passed++;
      console.log(`✅ PASS: ${name}`);
      testResults.push({ name, status: 'PASS', message: result.message });
    } else {
      failed++;
      console.log(`❌ FAIL: ${name}`);
      testResults.push({ name, status: 'FAIL', message: result.message });
    }
  } catch (error) {
    failed++;
    console.log(`❌ FAIL: ${name} - ${error.message}`);
    testResults.push({ name, status: 'FAIL', message: error.message });
  }
}

function curlGet(endpoint) {
  const cmd = `curl -s -X GET "${endpoint}" -H "Authorization: Bearer ${authToken}"`;
  const output = execSync(cmd, { encoding: 'utf-8' });
  return JSON.parse(output);
}

function curlPost(endpoint, data) {
  const jsonData = JSON.stringify(data);
  const cmd = `curl -s -X POST "${endpoint}" -H "Content-Type: application/json" -H "Authorization: Bearer ${authToken}" -d '${jsonData}'`;
  const output = execSync(cmd, { encoding: 'utf-8' });
  return JSON.parse(output);
}

function curlPostNoAuth(endpoint, data) {
  const jsonData = JSON.stringify(data);
  const cmd = `curl -s -X POST "${endpoint}" -H "Content-Type: application/json" -d '${jsonData}'`;
  const output = execSync(cmd, { encoding: 'utf-8' });
  return JSON.parse(output);
}

function runTests() {
  console.log('🚀 开始执行周报管理系统测试...');

  test('TC-001: 正确账号密码登录', () => {
    const result = curlPostNoAuth('https://xhui.hyupco.com/api/auth/login', { username: 'zh', password: 'Aa123456' });
    if (result.token) {
      authToken = result.token;
      return { pass: true, message: `登录成功，用户: ${result.user.display_name}` };
    }
    return { pass: false, message: result.error || '登录失败' };
  });

  test('TC-002: 错误账号登录', () => {
    const result = curlPostNoAuth('https://xhui.hyupco.com/api/auth/login', { username: 'nonexistent', password: 'password' });
    if (result.error && result.error.includes('账号或密码错误')) {
      return { pass: true, message: '正确拒绝错误账号' };
    }
    return { pass: false, message: result.error || '未正确处理错误账号' };
  });

  test('TC-003: 错误密码登录', () => {
    const result = curlPostNoAuth('https://xhui.hyupco.com/api/auth/login', { username: 'zh', password: 'wrongpassword' });
    if (result.error && result.error.includes('账号或密码错误')) {
      return { pass: true, message: '正确拒绝错误密码' };
    }
    return { pass: false, message: result.error || '未正确处理错误密码' };
  });

  test('TC-010: 工作周选择', () => {
    const result = curlGet('https://xhui.hyupco.com/api/weekly/week-range');
    if (result.weekStart && result.weekEnd) {
      return { pass: true, message: `工作周: ${result.weekStart} ~ ${result.weekEnd}` };
    }
    return { pass: false, message: '获取工作周失败' };
  });

  test('TC-011/TC-025: 查看项目列表', () => {
    const result = curlGet('https://xhui.hyupco.com/api/projects');
    if (result.projects && result.projects.length > 0) {
      return { pass: true, message: `获取到 ${result.projects.length} 个项目` };
    }
    return { pass: false, message: '获取项目列表失败' };
  });

  test('TC-020: 创建一级项目（管理员）', () => {
    const result = curlPost('https://xhui.hyupco.com/api/projects', { name: '测试项目一级', parent_id: null });
    if (result.id) {
      return { pass: true, message: `项目创建成功，ID: ${result.id}` };
    }
    return { pass: false, message: result.error || '创建项目失败' };
  });

  test('TC-018: 查看历史周报', () => {
    const result = curlGet('https://xhui.hyupco.com/api/weekly/my-reports');
    if (Array.isArray(result.reports)) {
      return { pass: true, message: `获取到 ${result.reports.length} 条历史周报` };
    }
    return { pass: false, message: '获取历史周报失败' };
  });

  test('TC-039: 周报提交概览（管理员）', () => {
    const result = curlGet('https://xhui.hyupco.com/api/reports/summary-overview');
    if (result.hasOwnProperty('totalUsers') && result.hasOwnProperty('submittedUsers')) {
      return { pass: true, message: `总用户: ${result.totalUsers}, 已提交: ${result.submittedUsers}` };
    }
    return { pass: false, message: '获取周报概览失败' };
  });

  test('SEC-009: 无Token访问API', () => {
    const cmd = `curl -s -X GET "https://xhui.hyupco.com/api/projects"`;
    const output = execSync(cmd, { encoding: 'utf-8' });
    const result = JSON.parse(output);
    if (result.error && result.error.includes('未授权')) {
      return { pass: true, message: '正确拒绝未授权访问' };
    }
    return { pass: false, message: '未正确处理未授权访问' };
  });

  test('PERF-004: 登录API响应时间', () => {
    const startTime = Date.now();
    curlPostNoAuth('https://xhui.hyupco.com/api/auth/login', { username: 'zh', password: 'Aa123456' });
    const responseTime = Date.now() - startTime;
    if (responseTime < 500) {
      return { pass: true, message: `响应时间: ${responseTime}ms` };
    }
    return { pass: false, message: `响应时间过长: ${responseTime}ms` };
  });

  test('PERF-005: 周报列表API响应时间', () => {
    const startTime = Date.now();
    curlGet('https://xhui.hyupco.com/api/weekly/my-reports');
    const responseTime = Date.now() - startTime;
    if (responseTime < 500) {
      return { pass: true, message: `响应时间: ${responseTime}ms` };
    }
    return { pass: false, message: `响应时间过长: ${responseTime}ms` };
  });

  generateReport();
}

function generateReport() {
  console.log('\n' + '='.repeat(60));
  console.log('测试报告汇总');
  console.log('='.repeat(60));
  console.log(`总用例数: ${passed + failed}`);
  console.log(`通过: ${passed}`);
  console.log(`失败: ${failed}`);
  console.log(`通过率: ${((passed / (passed + failed)) * 100).toFixed(2)}%`);

  const reportContent = `# 周报管理系统测试报告

> **测试日期**: ${new Date().toISOString()}
> **测试环境**: 线上环境 (47.111.150.110)
> **测试版本**: v3.0

## 测试概览

| 项目 | 数量 |
|---|---|
| 总用例数 | ${passed + failed} |
| 通过 | ${passed} |
| 失败 | ${failed} |
| 通过率 | ${((passed / (passed + failed)) * 100).toFixed(2)}% |

## 测试结果详情

${testResults.map((result, index) => `### ${index + 1}. ${result.name}

**状态**: ${result.status}
${result.message ? `**信息**: ${result.message}` : ''}`).join('\n\n')}

## 测试总结

${failed === 0 ? '✅ 所有测试用例通过' : `⚠️ 有 ${failed} 个测试用例失败，需要进一步排查`}

## 测试覆盖模块

| 模块 | 测试项 |
|---|---|
| 用户登录 | 正确登录、错误账号、错误密码 |
| 周报管理 | 工作周选择、历史周报查看 |
| 项目管理 | 项目列表、创建项目 |
| 报表分析 | 周报提交概览 |
| 安全测试 | 无Token访问控制 |
| 性能测试 | API响应时间 |`;

  fs.writeFileSync(path.join(__dirname, 'doc', '项目测试报告.md'), reportContent);
  console.log('\n📄 测试报告已保存到: doc/项目测试报告.md');
}

runTests();
