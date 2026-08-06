const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const dbPath = process.env.DATABASE_PATH || './data/weekly.db';
const dbDir = path.dirname(dbPath);

if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

let sqlDb = null;
let initialized = false;
let transactionDepth = 0;

function saveToDisk() {
  if (!sqlDb) return;
  const data = sqlDb.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(dbPath, buffer);
}

function checkInit() {
  if (!initialized || !sqlDb) {
    throw new Error('Database not initialized. Call initDatabase() first.');
  }
}

async function initDatabase() {
  const SQL = await initSqlJs({
    locateFile: file => path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', file)
  });

  try {
    const fileBuffer = fs.readFileSync(dbPath);
    if (fileBuffer && fileBuffer.length > 0) {
      sqlDb = new SQL.Database(fileBuffer);
    } else {
      sqlDb = new SQL.Database();
    }
  } catch (err) {
    sqlDb = new SQL.Database();
  }

  try { sqlDb.run('PRAGMA foreign_keys = ON'); } catch (e) {}

  const createUsersTable = `
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      role_type TEXT NOT NULL DEFAULT 'dev_engineer',
      is_admin INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `;

  const createProjectsTable = `
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      parent_id INTEGER,
      created_by INTEGER NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `;

  const createWeeklyReportsTable = `
    CREATE TABLE IF NOT EXISTS weekly_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      week_start_date DATE NOT NULL,
      week_end_date DATE NOT NULL,
      week_number INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      submitted_at DATETIME,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `;

  const createReportItemsTable = `
    CREATE TABLE IF NOT EXISTS report_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_id INTEGER NOT NULL,
      project_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `;

  const createHolidaysTable = `
    CREATE TABLE IF NOT EXISTS holidays (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      holiday_date DATE NOT NULL UNIQUE,
      name TEXT NOT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `;

  const createSummaryReportsTable = `
    CREATE TABLE IF NOT EXISTS summary_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      week_start_date DATE NOT NULL,
      week_end_date DATE NOT NULL,
      title TEXT,
      content TEXT NOT NULL,
      processed_by_ai INTEGER NOT NULL DEFAULT 0,
      checked_by_ai INTEGER NOT NULL DEFAULT 0,
      created_by INTEGER NOT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `;

  try {
    sqlDb.run(createUsersTable);
    sqlDb.run(createProjectsTable);
    sqlDb.run(createWeeklyReportsTable);
    sqlDb.run(createReportItemsTable);
    sqlDb.run(createHolidaysTable);
    sqlDb.run(createSummaryReportsTable);
    try { sqlDb.run('CREATE INDEX IF NOT EXISTS idx_reports_user_week ON weekly_reports(user_id, week_start_date)'); } catch(e) {}
    try {
      const duplicates = sqlDb.exec(`
        SELECT user_id, week_start_date, COUNT(*) AS count
        FROM weekly_reports
        GROUP BY user_id, week_start_date
        HAVING COUNT(*) > 1
      `);
      const hasDuplicates = duplicates.length > 0 && duplicates[0].values.length > 0;
      if (hasDuplicates) {
        console.warn('Skipped weekly report unique index because duplicate historical reports exist');
      } else {
        sqlDb.run('CREATE UNIQUE INDEX IF NOT EXISTS uq_weekly_reports_user_week ON weekly_reports(user_id, week_start_date)');
      }
    } catch (e) {
      console.warn('Unable to create weekly report unique index:', e.message);
    }
    try { sqlDb.run('CREATE INDEX IF NOT EXISTS idx_items_report ON report_items(report_id)'); } catch(e) {}
    try { sqlDb.run('CREATE INDEX IF NOT EXISTS idx_projects_parent ON projects(parent_id)'); } catch(e) {}
    try { sqlDb.run('ALTER TABLE summary_reports ADD COLUMN title TEXT'); } catch(e) {}
    try { sqlDb.run('ALTER TABLE summary_reports ADD COLUMN final_content TEXT'); } catch(e) {}
    try { sqlDb.run('ALTER TABLE users ADD COLUMN first_login INTEGER NOT NULL DEFAULT 0'); } catch(e) {}
    saveToDisk();
    initialized = true;
    console.log('Database tables created successfully');
  } catch (error) {
    console.error('Error creating tables:', error);
    initialized = true;
  }
}

function prepare(sql) {
  checkInit();
  return {
    run: function(...args) {
      const params = args.length > 0 ? args : [];
      sqlDb.run(sql, params);
      const results = sqlDb.exec('SELECT last_insert_rowid() AS lastId, changes() AS changeCount');
      let lastInsertRowid = 0;
      let changes = 0;
      if (results.length > 0 && results[0].values.length > 0) {
        lastInsertRowid = results[0].values[0][0];
        changes = results[0].values[0][1];
      }
      if (transactionDepth === 0) saveToDisk();
      return { lastInsertRowid, changes };
    },
    get: function(...args) {
      const params = args.length > 0 ? args : [];
      const results = sqlDb.exec(sql, params);
      if (results.length === 0 || results[0].values.length === 0) {
        return undefined;
      }
      const columns = results[0].columns;
      const firstRow = results[0].values[0];
      const row = {};
      columns.forEach((col, idx) => {
        row[col] = firstRow[idx];
      });
      return row;
    },
    all: function(...args) {
      const params = args.length > 0 ? args : [];
      const results = sqlDb.exec(sql, params);
      if (results.length === 0 || results[0].values.length === 0) {
        return [];
      }
      const columns = results[0].columns;
      return results[0].values.map(row => {
        const obj = {};
        columns.forEach((col, idx) => {
          obj[col] = row[idx];
        });
        return obj;
      });
    }
  };
}

const db = {
  prepare,
  exec: (sql) => {
    checkInit();
    const statements = sql.split(';').filter(s => s && s.trim());
    statements.forEach(stmt => {
      try { sqlDb.run(stmt); } catch (e) {}
    });
    if (transactionDepth === 0) saveToDisk();
  },
  pragma: (str) => {
    checkInit();
    try { sqlDb.run('PRAGMA ' + str); } catch (e) {}
  },
  transaction: (callback) => {
    checkInit();
    if (transactionDepth > 0) return callback();

    sqlDb.run('BEGIN IMMEDIATE');
    transactionDepth += 1;
    try {
      const result = callback();
      sqlDb.run('COMMIT');
      transactionDepth -= 1;
      saveToDisk();
      return result;
    } catch (error) {
      try { sqlDb.run('ROLLBACK'); } catch (rollbackError) {}
      transactionDepth -= 1;
      saveToDisk();
      throw error;
    }
  }
};

module.exports = {
  db,
  initDatabase
};
