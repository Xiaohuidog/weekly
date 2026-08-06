const { db } = require('../../config/database');
const { getWeekRange, formatDateFull } = require('../services/week.service');

const MAX_REPORT_ITEMS = 50;
const MAX_ITEM_CONTENT_LENGTH = 1000;

function createApiError(status, code, message) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
}

function normalizeWeekRange(weekStartDate) {
  if (weekStartDate === undefined || weekStartDate === null || weekStartDate === '') {
    return getWeekRange(new Date());
  }

  if (typeof weekStartDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(weekStartDate)) {
    throw createApiError(400, 'INVALID_WEEK_START_DATE', '工作周日期格式必须为 YYYY-MM-DD');
  }

  const date = new Date(`${weekStartDate}T12:00:00`);
  if (Number.isNaN(date.getTime()) || formatDateFull(date) !== weekStartDate) {
    throw createApiError(400, 'INVALID_WEEK_START_DATE', '工作周日期无效');
  }

  return getWeekRange(date);
}

function normalizeReportItems(items) {
  if (!Array.isArray(items) || items.length === 0 || items.length > MAX_REPORT_ITEMS) {
    throw createApiError(400, 'INVALID_REPORT_ITEMS', `周报事项数量必须在 1 到 ${MAX_REPORT_ITEMS} 条之间`);
  }

  return items.map((item, index) => {
    if (!item || typeof item !== 'object' || !Number.isSafeInteger(item.project_id) || item.project_id <= 0) {
      throw createApiError(400, 'INVALID_REPORT_ITEMS', `第 ${index + 1} 条事项的项目 ID 无效`);
    }
    if (typeof item.content !== 'string') {
      throw createApiError(400, 'INVALID_REPORT_ITEMS', `第 ${index + 1} 条事项内容无效`);
    }

    const content = item.content.trim();
    if (!content || content.length > MAX_ITEM_CONTENT_LENGTH) {
      throw createApiError(400, 'INVALID_REPORT_ITEMS', `第 ${index + 1} 条事项内容不能为空且不得超过 ${MAX_ITEM_CONTENT_LENGTH} 个字符`);
    }

    return { project_id: item.project_id, content };
  });
}

function validateProjectIds(items) {
  const projectIds = [...new Set(items.map(item => item.project_id))];
  const placeholders = projectIds.map(() => '?').join(', ');
  const projects = db.prepare(`
    SELECT id FROM projects WHERE id IN (${placeholders}) AND is_active = 1
  `).all(...projectIds);

  if (projects.length !== projectIds.length) {
    throw createApiError(400, 'PROJECT_NOT_FOUND', '周报中包含不存在或已停用的项目');
  }
}

function areItemsIdentical(currentItems, nextItems) {
  return currentItems.length === nextItems.length && currentItems.every((item, index) => (
    Number(item.project_id) === nextItems[index].project_id && item.content === nextItems[index].content
  ));
}

function insertReportItems(reportId, items) {
  const insertItem = db.prepare(`
    INSERT INTO report_items (report_id, project_id, content)
    VALUES (?, ?, ?)
  `);
  items.forEach(item => insertItem.run(reportId, item.project_id, item.content));
}

function getSubmittedReport(reportId) {
  return db.prepare(`
    SELECT id, status, week_start_date, week_end_date, week_number, submitted_at
    FROM weekly_reports WHERE id = ?
  `).get(reportId);
}

function submitWeeklyReport(req, res) {
  try {
    const userId = req.user.id;
    const weekRange = normalizeWeekRange(req.body?.week_start_date);
    const items = normalizeReportItems(req.body?.items);
    const weekStartDate = formatDateFull(weekRange.start);
    const weekEndDate = formatDateFull(weekRange.end);

    const result = db.transaction(() => {
      validateProjectIds(items);

      const reports = db.prepare(`
        SELECT id, status FROM weekly_reports
        WHERE user_id = ? AND week_start_date = ?
        ORDER BY id ASC
      `).all(userId, weekStartDate);

      if (reports.length > 1) {
        throw createApiError(409, 'DUPLICATE_REPORTS_EXIST', '该工作周存在重复历史周报，请联系管理员处理');
      }

      if (reports.length === 1 && reports[0].status === 'submitted') {
        const currentItems = db.prepare(`
          SELECT project_id, content FROM report_items WHERE report_id = ? ORDER BY id ASC
        `).all(reports[0].id);

        if (!areItemsIdentical(currentItems, items)) {
          throw createApiError(409, 'REPORT_ALREADY_SUBMITTED', '该工作周周报已提交，不能覆盖');
        }

        return { report: getSubmittedReport(reports[0].id), created: false, idempotent: true };
      }

      let reportId;
      let created = false;
      if (reports.length === 1) {
        reportId = reports[0].id;
        db.prepare('DELETE FROM report_items WHERE report_id = ?').run(reportId);
        db.prepare(`
          UPDATE weekly_reports
          SET week_end_date = ?, week_number = ?, status = 'submitted',
              submitted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(weekEndDate, weekRange.weekNumber, reportId);
      } else {
        const inserted = db.prepare(`
          INSERT INTO weekly_reports (
            user_id, week_start_date, week_end_date, week_number, status, submitted_at
          ) VALUES (?, ?, ?, ?, 'submitted', CURRENT_TIMESTAMP)
        `).run(userId, weekStartDate, weekEndDate, weekRange.weekNumber);
        reportId = inserted.lastInsertRowid;
        created = true;
      }

      insertReportItems(reportId, items);
      return { report: getSubmittedReport(reportId), created, idempotent: false };
    });

    res.status(result.created ? 201 : 200).json({
      ...result.report,
      item_count: items.length,
      idempotent: result.idempotent,
      message: result.idempotent ? '周报已提交，无需重复处理' : '周报提交成功'
    });
  } catch (error) {
    if (error.status && error.code) {
      return res.status(error.status).json({ error: error.message, code: error.code });
    }
    console.error('submitWeeklyReport error:', error);
    res.status(500).json({ error: '提交周报失败', code: 'REPORT_SUBMIT_FAILED' });
  }
}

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
  submitWeeklyReport,
  createReport,
  updateReport,
  submitReport,
  deleteReport
};
