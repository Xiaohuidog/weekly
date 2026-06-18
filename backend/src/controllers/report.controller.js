const { db } = require('../../config/database');
const { getWeekRange, formatDateFull } = require('../services/week.service');

function getMyReports(req, res) {
  try {
    const userId = req.user.id;
    
    const reports = db.prepare(`
      SELECT id, week_start_date, week_end_date, week_number, status, submitted_at, created_at
      FROM weekly_reports
      WHERE user_id = ?
      ORDER BY week_start_date DESC
    `).all(userId);

    res.json({ reports });
  } catch (error) {
    res.status(500).json({ error: '获取周报列表失败' });
  }
}

function getReportById(req, res) {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const report = db.prepare(`
      SELECT id, user_id, week_start_date, week_end_date, week_number, status, submitted_at
      FROM weekly_reports
      WHERE id = ? AND user_id = ?
    `).get(id, userId);

    if (!report) {
      return res.status(404).json({ error: '周报不存在' });
    }

    const items = db.prepare(`
      SELECT ri.id, ri.project_id, ri.content, p.name as project_name, p.parent_id, pp.name as parent_name
      FROM report_items ri
      JOIN projects p ON ri.project_id = p.id
      LEFT JOIN projects pp ON p.parent_id = pp.id
      WHERE ri.report_id = ?
      ORDER BY ri.id ASC
    `).all(id);

    res.json({ report, items });
  } catch (error) {
    res.status(500).json({ error: '获取周报详情失败' });
  }
}

async function createReport(req, res) {
  try {
    const userId = req.user.id;
    const { week_start_date, items } = req.body;

    const weekRange = getWeekRange(week_start_date);

    const existing = db.prepare(`
      SELECT id FROM weekly_reports 
      WHERE user_id = ? AND week_start_date = ?
    `).get(userId, formatDateFull(weekRange.start));

    if (existing) {
      return updateReport({ params: { id: existing.id }, body: { items }, user: { id: userId } }, res);
    }

    const insertReport = db.prepare(`
      INSERT INTO weekly_reports (user_id, week_start_date, week_end_date, week_number, status)
      VALUES (?, ?, ?, ?, 'draft')
    `);

    const result = insertReport.run(
      userId,
      formatDateFull(weekRange.start),
      formatDateFull(weekRange.end),
      weekRange.weekNumber
    );

    const reportId = result.lastInsertRowid;

    if (items && items.length > 0) {
      const insertItem = db.prepare(`
        INSERT INTO report_items (report_id, project_id, content)
        VALUES (?, ?, ?)
      `);

      items.forEach(item => {
        if (item.project_id && item.content) {
          insertItem.run(reportId, item.project_id, item.content);
        }
      });
    }

    res.status(201).json({ id: reportId, message: '创建成功' });
  } catch (error) {
    res.status(500).json({ error: '创建周报失败' });
  }
}

async function updateReport(req, res) {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const { items } = req.body;

    const report = db.prepare(`
      SELECT id, status FROM weekly_reports 
      WHERE id = ? AND user_id = ?
    `).get(id, userId);

    if (!report) {
      return res.status(404).json({ error: '周报不存在' });
    }

    db.prepare('DELETE FROM report_items WHERE report_id = ?').run(id);

    if (items && items.length > 0) {
      const insertItem = db.prepare(`
        INSERT INTO report_items (report_id, project_id, content)
        VALUES (?, ?, ?)
      `);

      items.forEach(item => {
        if (item.project_id && item.content) {
          insertItem.run(id, item.project_id, item.content);
        }
      });
    }

    db.prepare('UPDATE weekly_reports SET updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(id);

    res.json({ id, message: '更新成功' });
  } catch (error) {
    res.status(500).json({ error: '更新周报失败' });
  }
}

async function submitReport(req, res) {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const report = db.prepare(`
      SELECT id FROM weekly_reports 
      WHERE id = ? AND user_id = ?
    `).get(id, userId);

    if (!report) {
      return res.status(404).json({ error: '周报不存在' });
    }

    db.prepare(`
      UPDATE weekly_reports 
      SET status = 'submitted', submitted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(id);

    res.json({ message: '提交成功' });
  } catch (error) {
    res.status(500).json({ error: '提交周报失败' });
  }
}

async function deleteReport(req, res) {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const report = db.prepare(`
      SELECT id, status FROM weekly_reports 
      WHERE id = ? AND user_id = ?
    `).get(id, userId);

    if (!report) {
      return res.status(404).json({ error: '周报不存在' });
    }

    db.prepare('DELETE FROM report_items WHERE report_id = ?').run(id);
    db.prepare('DELETE FROM weekly_reports WHERE id = ?').run(id);

    res.json({ message: '删除成功' });
  } catch (error) {
    res.status(500).json({ error: '删除周报失败' });
  }
}

module.exports = {
  getMyReports,
  getReportById,
  createReport,
  updateReport,
  submitReport,
  deleteReport
};