const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const testDbPath = path.join(os.tmpdir(), `weekly-report-submit-${process.pid}.db`);
process.env.DATABASE_PATH = testDbPath;

const { db, initDatabase } = require('./config/database');
const { submitWeeklyReport } = require('./src/controllers/report.controller');

function callSubmit(body) {
  const result = {};
  const req = { user: { id: 1 }, body };
  const res = {
    status(code) { result.status = code; return this; },
    json(payload) { result.payload = payload; return this; }
  };
  submitWeeklyReport(req, res);
  return result;
}

async function run() {
  try {
    await initDatabase();
    db.prepare(`
      INSERT INTO users (id, username, password_hash, display_name, role_type)
      VALUES (1, 'report-test', 'not-used', '周报测试用户', 'dev_engineer')
    `).run();
    db.prepare('INSERT INTO projects (id, name, created_by) VALUES (1, ?, 1)').run('测试项目');

    const request = {
      week_start_date: '2026-07-15',
      user_id: 999,
      items: [{ project_id: 1, content: '  完成接口测试  ' }]
    };
    const created = callSubmit(request);
    assert.strictEqual(created.status, 201);
    assert.strictEqual(created.payload.status, 'submitted');
    assert.strictEqual(created.payload.week_start_date, '2026-07-13');
    assert.strictEqual(created.payload.idempotent, false);
    assert.strictEqual(
      db.prepare('SELECT user_id FROM weekly_reports WHERE id = ?').get(created.payload.id).user_id,
      1
    );

    const retried = callSubmit(request);
    assert.strictEqual(retried.status, 200);
    assert.strictEqual(retried.payload.id, created.payload.id);
    assert.strictEqual(retried.payload.idempotent, true);

    const conflict = callSubmit({
      week_start_date: '2026-07-13',
      items: [{ project_id: 1, content: '修改后的事项' }]
    });
    assert.strictEqual(conflict.status, 409);
    assert.strictEqual(conflict.payload.code, 'REPORT_ALREADY_SUBMITTED');

    const invalidProject = callSubmit({
      week_start_date: '2026-07-20',
      items: [{ project_id: 999, content: '不应写入的事项' }]
    });
    assert.strictEqual(invalidProject.status, 400);
    assert.strictEqual(invalidProject.payload.code, 'PROJECT_NOT_FOUND');
    assert.strictEqual(db.prepare('SELECT COUNT(*) AS count FROM weekly_reports').get().count, 1);
    assert.ok(db.prepare(`
      SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'uq_weekly_reports_user_week'
    `).get());

    console.log('report submit contract: ok');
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
