const { db } = require('../../config/database');
const { getWeekRange, formatDateFull, getWeeksInRange } = require('../services/week.service');

function getOverview(req, res) {
  try {
    const { week_start_date } = req.query;
    const date = week_start_date ? new Date(week_start_date) : new Date();
    const weekRange = getWeekRange(date);

    const totalUsers = db.prepare('SELECT COUNT(*) as count FROM users WHERE is_active = 1').get().count;
    
    const submittedCount = db.prepare(`
      SELECT COUNT(DISTINCT user_id) as count 
      FROM weekly_reports 
      WHERE week_start_date = ? AND status = 'submitted'
    `).get(formatDateFull(weekRange.start)).count;

    const unsubmittedCount = totalUsers - submittedCount;
    const rate = totalUsers > 0 ? Math.round((submittedCount / totalUsers) * 100) : 0;

    res.json({
      weekStart: weekRange.startStr,
      weekEnd: weekRange.endStr,
      submittedCount,
      unsubmittedCount,
      totalCount: totalUsers,
      submitRate: rate
    });
  } catch (error) {
    res.status(500).json({ error: '获取概览数据失败' });
  }
}

function getProjectStats(req, res) {
  try {
    const { week_start_date } = req.query;
    const date = week_start_date ? new Date(week_start_date) : new Date();
    const weekRange = getWeekRange(date);

    const stats = db.prepare(`
      SELECT p.id, p.name, COUNT(ri.id) as count
      FROM projects p
      LEFT JOIN report_items ri ON p.id = ri.project_id
      LEFT JOIN weekly_reports wr ON ri.report_id = wr.id
      WHERE wr.week_start_date = ? AND wr.status = 'submitted'
      GROUP BY p.id, p.name
      ORDER BY count DESC
      LIMIT 10
    `).all(formatDateFull(weekRange.start));

    res.json({ stats });
  } catch (error) {
    res.status(500).json({ error: '获取项目活跃度数据失败' });
  }
}

function getPersonStats(req, res) {
  try {
    const { week_start_date } = req.query;
    const date = week_start_date ? new Date(week_start_date) : new Date();
    const weekRange = getWeekRange(date);

    const stats = db.prepare(`
      SELECT u.id, u.display_name, COUNT(ri.id) as count
      FROM users u
      LEFT JOIN weekly_reports wr ON u.id = wr.user_id
      LEFT JOIN report_items ri ON wr.id = ri.report_id
      WHERE wr.week_start_date = ? AND wr.status = 'submitted'
      GROUP BY u.id, u.display_name
      ORDER BY count DESC
    `).all(formatDateFull(weekRange.start));

    res.json({ stats });
  } catch (error) {
    res.status(500).json({ error: '获取人员工作量数据失败' });
  }
}

function getTrendStats(req, res) {
  try {
    const now = new Date();
    const fourWeeksAgo = new Date(now);
    fourWeeksAgo.setDate(fourWeeksAgo.getDate() - 28);

    const weeks = getWeeksInRange(fourWeeksAgo, now);
    const totalUsers = db.prepare('SELECT COUNT(*) as count FROM users WHERE is_active = 1').get().count;

    const trend = weeks.map(week => {
      const submittedCount = db.prepare(`
        SELECT COUNT(DISTINCT user_id) as count 
        FROM weekly_reports 
        WHERE week_start_date = ? AND status = 'submitted'
      `).get(formatDateFull(week.start)).count;
      
      const rate = totalUsers > 0 ? Math.round((submittedCount / totalUsers) * 100) : 0;

      return {
        weekLabel: `${week.year}第${week.weekNumber}周`,
        weekStart: week.startStr,
        submittedCount,
        totalCount: totalUsers,
        submitRate: rate
      };
    });

    res.json({ trend });
  } catch (error) {
    res.status(500).json({ error: '获取趋势数据失败' });
  }
}

module.exports = {
  getOverview,
  getProjectStats,
  getPersonStats,
  getTrendStats
};