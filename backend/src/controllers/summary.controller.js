const { db } = require('../../config/database');
const { getWeekRange, formatDateFull } = require('../services/week.service');
const { generateWordDocument, generatePDFDocument } = require('../services/export.service');

function textToProjects(text) {
  if (!text || !text.trim()) return [];
  const lines = text.split('\n');
  const projects = [];
  let currentProject = null;
  let currentCategory = null;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    // 计算缩进
    let indent = 0;
    while (indent < rawLine.length && (rawLine.charAt(indent) === ' ' || rawLine.charAt(indent) === '\t')) {
      indent++;
    }

    // 检测是否是内容条目（以数字开头）
    const contentMatch = trimmed.match(/^(\d+)[.、]\s*(.+)$/);

    if (contentMatch) {
      const contentText = contentMatch[2];
      if (!currentCategory) {
        if (!currentProject) {
          currentProject = { name: '其他', items: [] };
          projects.push(currentProject);
        }
        currentCategory = { name: '内容', items: [] };
        currentProject.items.push(currentCategory);
      }
      currentCategory.items.push({ content: contentText });
    } else if (indent >= 2) {
      if (!currentProject) {
        currentProject = { name: '其他', items: [] };
        projects.push(currentProject);
      }
      const cleanName = trimmed.replace(/^\s*\d+[.、\s]+/, '').trim();
      currentCategory = { name: cleanName, items: [] };
      currentProject.items.push(currentCategory);
    } else {
      currentProject = { name: trimmed, items: [] };
      currentCategory = null;
      projects.push(currentProject);
    }
  }

  return projects;
}

function projectsToText(projects) {
  if (!projects || projects.length === 0) return '';
  const lines = [];
  for (let i = 0; i < projects.length; i++) {
    const p = projects[i];
    lines.push(p.name || '');
    lines.push('');
    if (p.items) {
      for (let j = 0; j < p.items.length; j++) {
        const cat = p.items[j];
        lines.push('  ' + (cat.name || ''));
        if (cat.items) {
          for (let k = 0; k < cat.items.length; k++) {
            const c = cat.items[k];
            let content = String(c.content || '').replace(/^\s*\d+[.、\s]+/, '').trim();
            lines.push('    ' + (k + 1) + '. ' + content);
          }
        }
        lines.push('');
      }
    }
    lines.push('');
  }
  return lines.join('\n');
}

function getSummary(req, res) {
  try {
    const { week_start_date } = req.query;
    const date = week_start_date ? new Date(week_start_date) : new Date();
    const weekRange = getWeekRange(date);

    const reports = db.prepare(`
      SELECT wr.*, u.username, u.display_name, u.role_type
      FROM weekly_reports wr
      JOIN users u ON wr.user_id = u.id
      WHERE wr.week_start_date = ? AND wr.status = 'submitted'
    `).all(formatDateFull(weekRange.start));

    const items = db.prepare(`
      SELECT ri.*, p.name as project_name, p.parent_id
      FROM report_items ri
      JOIN projects p ON ri.project_id = p.id
      WHERE ri.report_id IN (SELECT id FROM weekly_reports WHERE week_start_date = ?)
    `).all(formatDateFull(weekRange.start));

    const users = db.prepare('SELECT id, display_name, role_type, is_active FROM users WHERE is_active = 1').all();

    const submittedUserIds = new Set(reports.map(r => r.user_id));
    const unsubmittedUsers = users.filter(u => !submittedUserIds.has(u.id));

    const savedSummary = db.prepare(`
      SELECT title, final_content FROM summary_reports WHERE week_start_date = ?
    `).get(formatDateFull(weekRange.start));

    let projects;
    let hasFinalContent = false;
    if (savedSummary && savedSummary.final_content) {
      const fc = savedSummary.final_content.trim();
      if (fc.startsWith('[') || fc.startsWith('{')) {
        try {
          projects = JSON.parse(savedSummary.final_content);
          hasFinalContent = true;
        } catch (e) {
          projects = textToProjects(savedSummary.final_content);
          hasFinalContent = true;
        }
      } else {
        projects = textToProjects(savedSummary.final_content);
        hasFinalContent = true;
      }
    } else {
      projects = groupByProject(reports, items);
    }

    const summary = {
      weekStart: weekRange.startStr,
      weekEnd: weekRange.endStr,
      weekNumber: weekRange.weekNumber,
      year: weekRange.year,
      submittedCount: reports.length,
      totalCount: users.length,
      submittedUsers: reports.map(r => ({
        id: r.user_id,
        display_name: r.display_name,
        role_type: r.role_type
      })),
      unsubmittedUsers,
      projects,
      hasFinalContent,
      title: savedSummary?.title || ''
    };

    res.json(summary);
  } catch (error) {
    console.error('getSummary error:', error);
    res.status(500).json({ error: '获取汇总数据失败' });
  }
}

function cleanContent(content) {
  return content.replace(/^\s*\d+\.\s*/, '').trim();
}

const ROLE_SORT_ORDER = {
  product_engineer: 1,
  ui_designer: 2,
  dev_engineer: 3
};

function isProductOrDesignRole(role_type) {
  return role_type === 'product_engineer' || role_type === 'ui_designer';
}

function isTechRole(role_type) {
  return !isProductOrDesignRole(role_type);
}

function groupByProject(reports, items) {
  const projectInfoMap = {};

  items.forEach(item => {
    const parentId = item.parent_id ? parseInt(item.parent_id) : null;
    projectInfoMap[item.project_id] = {
      name: item.project_name,
      parent_id: parentId
    };
  });

  const result = [];
  const parentProjectIds = new Set(
    Object.keys(projectInfoMap)
      .map(k => parseInt(k))
      .filter(id => !projectInfoMap[id].parent_id)
  );

  parentProjectIds.forEach(parentId => {
    const parentName = projectInfoMap[parentId].name;
    const subProjectIds = Object.keys(projectInfoMap)
      .map(k => parseInt(k))
      .filter(id => projectInfoMap[id].parent_id === parentId);

    const sortedItems = [];

    const parentProductDesignItems = items
      .filter(item => parseInt(item.project_id) === parentId)
      .map(item => {
        const report = reports.find(r => r.id === item.report_id);
        return report ? {
          author: report.display_name,
          role_type: report.role_type,
          content: cleanContent(item.content)
        } : null;
      })
      .filter(Boolean)
      .filter(item => isProductOrDesignRole(item.role_type))
      .sort((a, b) => (ROLE_SORT_ORDER[a.role_type] || 99) - (ROLE_SORT_ORDER[b.role_type] || 99));

    if (parentProductDesignItems.length > 0) {
      sortedItems.push({
        type: 'category',
        name: '产品设计',
        items: parentProductDesignItems
      });
    }

    subProjectIds.forEach(subId => {
      const subProjectName = projectInfoMap[subId].name;
      const subProjectItems = items
        .filter(item => parseInt(item.project_id) === subId)
        .map(item => {
          const report = reports.find(r => r.id === item.report_id);
          return report ? {
            author: report.display_name,
            role_type: report.role_type,
            content: cleanContent(item.content)
          } : null;
        })
        .filter(Boolean)
        .sort((a, b) => (ROLE_SORT_ORDER[a.role_type] || 99) - (ROLE_SORT_ORDER[b.role_type] || 99));

      if (subProjectItems.length > 0) {
        sortedItems.push({
          type: 'subproject',
          name: subProjectName,
          items: subProjectItems
        });
      }
    });

    const parentTechRndItems = items
      .filter(item => parseInt(item.project_id) === parentId)
      .map(item => {
        const report = reports.find(r => r.id === item.report_id);
        return report ? {
          author: report.display_name,
          role_type: report.role_type,
          content: cleanContent(item.content)
        } : null;
      })
      .filter(Boolean)
      .filter(item => isTechRole(item.role_type))
      .sort((a, b) => (ROLE_SORT_ORDER[a.role_type] || 99) - (ROLE_SORT_ORDER[b.role_type] || 99));

    if (parentTechRndItems.length > 0) {
      sortedItems.push({
        type: 'category',
        name: '技术研发',
        items: parentTechRndItems
      });
    }

    if (sortedItems.length > 0) {
      result.push({
        id: parentId,
        name: parentName,
        items: sortedItems
      });
    }
  });

  return result;
}

function getCategoryByRole(role_type) {
  if (role_type === 'product_engineer' || role_type === 'ui_designer') {
    return '产品设计';
  }
  return '技术研发';
}

async function saveSummary(req, res) {
  try {
    const { week_start_date, content, processed_by_ai, checked_by_ai, title, final_content } = req.body;
    const userId = req.user.id;

    const weekRange = getWeekRange(week_start_date);

    const existing = db.prepare(`
      SELECT id FROM summary_reports WHERE week_start_date = ?
    `).get(formatDateFull(weekRange.start));

    if (existing) {
      if (final_content !== undefined) {
        db.prepare(`
          UPDATE summary_reports 
          SET content = ?, processed_by_ai = ?, checked_by_ai = ?, title = ?, final_content = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(content || '', processed_by_ai ? 1 : 0, checked_by_ai ? 1 : 0, title || '', final_content || null, existing.id);
      } else {
        db.prepare(`
          UPDATE summary_reports 
          SET content = ?, processed_by_ai = ?, checked_by_ai = ?, title = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(content || '', processed_by_ai ? 1 : 0, checked_by_ai ? 1 : 0, title || '', existing.id);
      }
    } else {
      db.prepare(`
        INSERT INTO summary_reports (week_start_date, week_end_date, content, processed_by_ai, checked_by_ai, title, final_content, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        formatDateFull(weekRange.start),
        formatDateFull(weekRange.end),
        content || '',
        processed_by_ai ? 1 : 0,
        checked_by_ai ? 1 : 0,
        title || '',
        final_content || null,
        userId
      );
    }

    res.json({ message: '保存成功' });
  } catch (error) {
    console.error('saveSummary error:', error);
    res.status(500).json({ error: '保存汇总失败' });
  }
}

async function resetFinalContent(req, res) {
  try {
    const { week_start_date } = req.body;
    const weekRange = getWeekRange(week_start_date);

    const existing = db.prepare(`
      SELECT id FROM summary_reports WHERE week_start_date = ?
    `).get(formatDateFull(weekRange.start));

    if (existing) {
      db.prepare(`
        UPDATE summary_reports SET final_content = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?
      `).run(existing.id);
    }

    res.json({ message: '已重置为原始汇总内容' });
  } catch (error) {
    res.status(500).json({ error: '重置失败' });
  }
}

async function exportWord(req, res) {
  try {
    const { week_start_date, title } = req.query;
    const date = week_start_date ? new Date(week_start_date) : new Date();
    const weekRange = getWeekRange(date);

    const savedSummary = db.prepare(`
      SELECT final_content FROM summary_reports WHERE week_start_date = ?
    `).get(formatDateFull(weekRange.start));

    let projects;
    if (savedSummary && savedSummary.final_content) {
      const fc = savedSummary.final_content.trim();
      if (fc.startsWith('[') || fc.startsWith('{')) {
        try {
          projects = JSON.parse(savedSummary.final_content);
        } catch (e) {
          projects = null;
        }
      } else {
        projects = textToProjects(savedSummary.final_content);
      }
    }

    if (!projects || projects.length === 0) {
      const reports = db.prepare(`
        SELECT wr.*, u.username, u.display_name, u.role_type
        FROM weekly_reports wr
        JOIN users u ON wr.user_id = u.id
        WHERE wr.week_start_date = ? AND wr.status = 'submitted'
      `).all(formatDateFull(weekRange.start));

      const items = db.prepare(`
        SELECT ri.*, p.name as project_name, p.parent_id
        FROM report_items ri
        JOIN projects p ON ri.project_id = p.id
        WHERE ri.report_id IN (SELECT id FROM weekly_reports WHERE week_start_date = ?)
      `).all(formatDateFull(weekRange.start));

      projects = groupByProject(reports, items);
    }

    const summaryData = {
      weekStart: weekRange.startStr,
      weekEnd: weekRange.endStr,
      projects
    };

    const buffer = await generateWordDocument(summaryData);
    const filename = title || `周报_${weekRange.year}年第${weekRange.weekNumber}周`;

    res.json({
      success: true,
      filename: `${filename}.docx`,
      content: buffer.toString('base64')
    });
  } catch (error) {
    console.error('Export Word error:', error);
    res.status(500).json({ success: false, error: '导出Word失败' });
  }
}

async function exportPDF(req, res) {
  try {
    const { week_start_date, title } = req.query;
    const date = week_start_date ? new Date(week_start_date) : new Date();
    const weekRange = getWeekRange(date);

    const savedSummary = db.prepare(`
      SELECT final_content FROM summary_reports WHERE week_start_date = ?
    `).get(formatDateFull(weekRange.start));

    let projects;
    if (savedSummary && savedSummary.final_content) {
      const fc = savedSummary.final_content.trim();
      if (fc.startsWith('[') || fc.startsWith('{')) {
        try {
          projects = JSON.parse(savedSummary.final_content);
        } catch (e) {
          projects = null;
        }
      } else {
        projects = textToProjects(savedSummary.final_content);
      }
    }

    if (!projects || projects.length === 0) {
      const reports = db.prepare(`
        SELECT wr.*, u.username, u.display_name, u.role_type
        FROM weekly_reports wr
        JOIN users u ON wr.user_id = u.id
        WHERE wr.week_start_date = ? AND wr.status = 'submitted'
      `).all(formatDateFull(weekRange.start));

      const items = db.prepare(`
        SELECT ri.*, p.name as project_name, p.parent_id
        FROM report_items ri
        JOIN projects p ON ri.project_id = p.id
        WHERE ri.report_id IN (SELECT id FROM weekly_reports WHERE week_start_date = ?)
      `).all(formatDateFull(weekRange.start));

      projects = groupByProject(reports, items);
    }

    const summaryData = {
      weekStart: weekRange.startStr,
      weekEnd: weekRange.endStr,
      projects
    };

    const buffer = await generatePDFDocument(summaryData);
    const filename = encodeURIComponent(title || `周报_${weekRange.year}年第${weekRange.weekNumber}周`);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.pdf"`);
    res.send(buffer);
  } catch (error) {
    console.error('Export PDF error:', error);
    res.status(500).json({ error: '导出PDF失败' });
  }
}

module.exports = {
  getSummary,
  saveSummary,
  resetFinalContent,
  exportWord,
  exportPDF
};
