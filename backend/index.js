require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const { initDatabase } = require('./config/database');
const { holidays2026 } = require('./config/holidays');
const { db } = require('./config/database');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const authRoutes = require('./src/routes/auth.routes');
const userRoutes = require('./src/routes/user.routes');
const projectRoutes = require('./src/routes/project.routes');
const reportRoutes = require('./src/routes/report.routes');
const summaryRoutes = require('./src/routes/summary.routes');
const statsRoutes = require('./src/routes/stats.routes');
const aiRoutes = require('./src/routes/ai.routes');
const exportRoutes = require('./src/routes/export.routes');
const { errorHandler, notFoundHandler } = require('./src/middleware/error.middleware');

const app = express();
const PORT = process.env.PORT || 3000;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
const NODE_ENV = process.env.NODE_ENV || 'development';

const corsOrigins = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(',').map(o => o.trim())
  : [FRONTEND_URL, 'http://localhost:5173', 'http://localhost:5174', 'http://localhost:5175'];

app.use(cors({
  origin: corsOrigins,
  credentials: true
}));

app.use(express.json());
app.use(cookieParser());

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/report', reportRoutes);
app.use('/api/summary', summaryRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/export', exportRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

async function initData() {
  const adminExists = db.prepare('SELECT id FROM users WHERE username = ?').get('laodeng');
  if (!adminExists) {
    const tempPassword = crypto.randomBytes(8).toString('hex') + 'A1!';
    const passwordHash = await bcrypt.hash(tempPassword, 10);
    db.prepare(`
      INSERT INTO users (username, password_hash, display_name, role_type, is_admin, first_login)
      VALUES (?, ?, ?, ?, 1, 1)
    `).run('laodeng', passwordHash, '管理员', 'dev_engineer');
    console.log('Admin user created: laodeng (首次登录请修改密码，临时密码已写入后端启动日志)');
    console.log('临时密码: ' + tempPassword);
  }

  const holidayCount = db.prepare('SELECT COUNT(*) as count FROM holidays').get().count;
  if (holidayCount === 0) {
    const insertHoliday = db.prepare('INSERT INTO holidays (holiday_date, name) VALUES (?, ?)');
    holidays2026.forEach(holiday => {
      insertHoliday.run(holiday.date, holiday.name);
    });
    console.log('Holidays data initialized');
  }

  const projectCount = db.prepare('SELECT COUNT(*) as count FROM projects WHERE parent_id IS NULL').get().count;
  if (projectCount === 0) {
    const adminId = db.prepare('SELECT id FROM users WHERE username = ?').get('laodeng').id;
    
    db.prepare('INSERT INTO projects (name, parent_id, created_by) VALUES (?, ?, ?)')
      .run('一站式项目', null, adminId);
    db.prepare('INSERT INTO projects (name, parent_id, created_by) VALUES (?, ?, ?)')
      .run('智慧经营项目', null, adminId);
    db.prepare('INSERT INTO projects (name, parent_id, created_by) VALUES (?, ?, ?)')
      .run('智慧服务区系统', null, adminId);
    
    console.log('Default projects created');
  }
}

initDatabase().then(() => initData()).then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT} (${NODE_ENV})`);
  });
}).catch(error => {
  console.error('Initialization failed:', error);
  process.exit(1);
});