const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const testDbPath = path.join(os.tmpdir(), `weekly-summary-roles-${process.pid}.db`);
process.env.DATABASE_PATH = testDbPath;

const { db, initDatabase } = require('./config/database');
const { getSummary } = require('./src/controllers/summary.controller');

function callGetSummary(weekStartDate) {
  const result = {};
  const req = { query: { week_start_date: weekStartDate } };
  const res = {
    status(code) { result.status = code; return this; },
    json(payload) { result.payload = payload; return this; }
  };
  getSummary(req, res);
  return result;
}

async function run() {
  try {
    await initDatabase();

    const users = [
      [1, 'product-test', '产品同事', 'product_engineer'],
      [2, 'qa-test', '测试同事', 'test_engineer'],
      [3, 'dev-test', '研发同事', 'dev_engineer']
    ];
    users.forEach(([id, username, displayName, roleType]) => {
      db.prepare(`
        INSERT INTO users (id, username, password_hash, display_name, role_type)
        VALUES (?, ?, 'not-used', ?, ?)
      `).run(id, username, displayName, roleType);
    });

    db.prepare('INSERT INTO projects (id, name, created_by) VALUES (1, ?, 1)').run('一级项目');

    users.forEach(([id], index) => {
      const reportId = index + 1;
      db.prepare(`
        INSERT INTO weekly_reports
          (id, user_id, week_start_date, week_end_date, week_number, status)
        VALUES (?, ?, '2026-09-14', '2026-09-20', 38, 'submitted')
      `).run(reportId, id);
      db.prepare(`
        INSERT INTO report_items (report_id, project_id, content)
        VALUES (?, 1, ?)
      `).run(reportId, `角色事项${id}`);
    });

    const result = callGetSummary('2026-09-14');
    assert.strictEqual(result.status, undefined);
    assert.ok(result.payload);
    assert.strictEqual(result.payload.projects.length, 1);

    const categories = result.payload.projects[0].items;
    assert.deepStrictEqual(categories.map(item => item.name), ['产品设计', '技术研发', '项目测试']);
    assert.deepStrictEqual(categories[0].items, [{ content: '角色事项1' }]);
    assert.deepStrictEqual(categories[1].items, [{ content: '角色事项3' }]);
    assert.deepStrictEqual(categories[2].items, [{ content: '角色事项2' }]);

    console.log('summary role grouping: ok');
  } finally {
    for (const suffix of ['', '-wal', '-shm']) {
      fs.rmSync(testDbPath + suffix, { force: true });
    }
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
