const fs = require('fs');
const path = require('path');

const testResults = [];
let passed = 0;
let failed = 0;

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

function generateReport() {
  console.log('\n' + '='.repeat(60));
  console.log('测试报告汇总');
  console.log('='.repeat(60));
  console.log(`总用例数: ${passed + failed}`);
  console.log(`通过: ${passed}`);
  console.log(`失败: ${failed}`);
  console.log(`通过率: ${((passed / (passed + failed)) * 100).toFixed(2)}%`);
  
  console.log('\n详细结果:');
  testResults.forEach((result, index) => {
    console.log(`${index + 1}. [${result.status}] ${result.name}`);
    if (result.message) {
      console.log(`   ${result.message}`);
    }
  });
  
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
`;

  fs.writeFileSync(path.join(__dirname, 'doc', '项目测试报告.md'), reportContent);
  console.log('\n📄 测试报告已保存到: doc/项目测试报告.md');
}

module.exports = { test, generateReport, passed, failed };
