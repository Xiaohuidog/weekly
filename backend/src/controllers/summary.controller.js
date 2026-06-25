const { db } = require('../../config/database');
const { getWeekRange, formatDateFull } = require('../services/week.service');
const { generateWordDocument, generatePDFDocument } = require('../services/export.service');

function textToProjects(text) {
  if (!text || !text.trim()) return [];
  const lines = text.split('\n');
  const projects = [];
  let currentProject = null;
  let currentCategory = null;

  const knownProjectNames = [
    '一站式项目',
    '智慧经营项目',
    '智慧服务区系统',
    '智慧服务区流量管理系统',
    '全站智能监测大屏',
    '收费站收费软件'
  ];
  const knownCategoryNames = [
    '产品设计',
    '小程序（数转版）',
    '小程序（在线版）',
    'Web 端',
    'Android/iOS端',
    '管理后台',
    '海丝商城',
    '内容'
  ];

  function stripNumbering(str) {
    return String(str || '')
      .replace(/^\s*(?:[\(（]\d+[\)\）]|\d+(?:[.、,]\d+)*[.、,]?)\s+/, '')
      .replace(/^\s*[①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮]\s*/, '')
      .replace(/^\s*\d+[.、\s]+/, '')
      .trim();
  }

  function stripTrailingPunctuation(str) {
    return String(str || '').replace(/[。？！；：,;:\s]+$/, '').trim();
  }

  function isKnownProject(str) {
    return knownProjectNames.includes(stripTrailingPunctuation(stripNumbering(str)));
  }

  function isKnownCategory(str) {
    return knownCategoryNames.includes(stripTrailingPunctuation(stripNumbering(str)));
  }

  function looksLikeContent(str) {
    const clean = stripTrailingPunctuation(stripNumbering(str));
    if (!clean) return false;
    if (/^\d+[.、]\s*/.test(str)) return true;
    if (/[，；、：]/.test(clean)) return true;
    if (clean.length >= 18) return true;
    if (/^(完成|修复|优化|调整|新增|对接|梳理|完善|处理|测试|发布|开发|设计|重构|支持|实现|排查|解决)/.test(clean)) return true;
    return false;
  }

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    let indent = 0;
    while (indent < rawLine.length && (rawLine.charAt(indent) === ' ' || rawLine.charAt(indent) === '\t')) {
      indent++;
    }

    if (indent >= 4 || (currentCategory && looksLikeContent(trimmed) && !isKnownProject(trimmed) && !isKnownCategory(trimmed))) {
      if (!currentCategory) {
        if (!currentProject) {
          currentProject = { name: '其他', items: [] };
          projects.push(currentProject);
        }
        currentCategory = { name: '内容', items: [] };
        currentProject.items.push(currentCategory);
      }
      currentCategory.items.push({ content: stripNumbering(trimmed) });
    } else if (indent >= 1 || (currentProject && isKnownCategory(trimmed))) {
      if (!currentProject) {
        currentProject = { name: '其他', items: [] };
        projects.push(currentProject);
      }
      currentCategory = { name: stripTrailingPunctuation(stripNumbering(trimmed)), items: [] };
      currentProject.items.push(currentCategory);
    } else {
      currentProject = { name: stripTrailingPunctuation(stripNumbering(trimmed)), items: [] };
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
            let content = String(c.content || '')
              .replace(/^\s*(?:[\(（]\d+[\)\）]|\d+(?:[.、,]\d+)*[.、,]?)\s+/, '')
              .replace(/^\s*[①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮]\s*/, '')
              .replace(/^\s*\d+[.、\s]+/, '')
              .trim();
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
  if (!content) return '';
  let text = String(content);
  // 去除常见编号前缀：1. / 1、 / 1, / 1.1. / 1,1, / 1-1 / (1) / ①
  text = text.replace(/^\s*(?:[\(（]\d+[\)\）]|\d+(?:[.、,]\d+)*[.、,]?)\s+/, '');
  text = text.replace(/^\s*[①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮]\s*/, '');
  text = text.replace(/^\s*[-•·●○★▪◆◇□■▲△▽▼]\s+/, '');
  text = text.replace(/^\s*\d+[.、\s]+/, '');
  // 去除「产品设计1,」「产品设计2.」「产品设计3、」等用户手写的中文项目混合编号
  text = text.replace(/^\s*产品设计\s*\d+\s*[,、.、]\s*/, '');
  text = text.replace(/^\s*产品设计\s*\d*\s*/, '');
  return text.trim();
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

/**
 * 汇总规则：
 * - 所有工作内容按一级项目分组
 * - 产品策划/UI设计师的工作 → "产品设计"（扁平列表）
 * - 工程师的工作 → 按二级项目分组（每个二级项目是独立分类块，下方逐条展示工作内容）
 * - 一级项目与二级项目的顺序，与项目管理列表完全一致（projects 表 parent_id NULLS FIRST, created_at ASC）
 */
function groupByProject(reports, items) {
  console.log('[groupByProject DEBUG] reports.length =', reports.length, 'items.length =', items.length);
  if (reports.length > 0) console.log('[DEBUG] 第一个报告示例:', JSON.stringify(reports[0]).substring(0, 200));
  if (items.length > 0) console.log('[DEBUG] 第一个条目示例:', JSON.stringify(items[0]).substring(0, 200));
  const projectInfoMap = {};
  // 0) 从 projects 表获取项目的官方顺序（与项目管理列表一致）
  let officialProjectOrder = {};  // project_id -> 全局序号（0, 1, 2, ...）
  let officialProjectMap = {};    // project_id -> { name, parent_id }
  try {
    const allProjects = db.prepare(
      `SELECT id, name, parent_id, created_at FROM projects WHERE is_active = 1 ORDER BY parent_id NULLS FIRST, created_at ASC`
    ).all();
    allProjects.forEach((p, idx) => {
      officialProjectOrder[p.id] = idx;
      officialProjectMap[p.id] = {
        name: p.name,
        parent_id: p.parent_id ? parseInt(p.parent_id) : null
      };
    });
  } catch (e) {
    // 如查询失败，后续会 fallback
  }

  // 1) 注册所有项目（一级项目即使自身没有任何条目，也必须注册）
  //    优先使用官方 projects 表的 name/parent_id，避免被 items 里的临时数据污染
  items.forEach(item => {
    const pid = parseInt(item.project_id);
    const official = officialProjectMap[pid];

    if (official) {
      projectInfoMap[pid] = {
        name: official.name,
        parent_id: official.parent_id
      };
      // 如果是二级项目，也把父级一级项目注册进来（如果还没注册）
      if (official.parent_id !== null && !projectInfoMap[official.parent_id]) {
        const parentOfficial = officialProjectMap[official.parent_id];
        projectInfoMap[official.parent_id] = {
          name: parentOfficial ? parentOfficial.name : item.project_name,
          parent_id: null
        };
      }
    } else {
      const parentId = item.parent_id ? parseInt(item.parent_id) : null;
      projectInfoMap[pid] = {
        name: item.project_name,
        parent_id: parentId,
        _autoParent: true
      };
      if (parentId !== null && !projectInfoMap[parentId]) {
        projectInfoMap[parentId] = {
          name: item.project_name,
          parent_id: null,
          _autoParent: true
        };
      }
    }
  });

  // 2) 兜底补全 _autoParent 项目的名称（理论上 0) 已经搞定，这里是最后保障）
  const needNameIds = Object.keys(projectInfoMap).filter(k => projectInfoMap[k]._autoParent);
  if (needNameIds.length > 0) {
    try {
      const placeholder = needNameIds.map(() => '?').join(',');
      const rows = db.prepare(
        `SELECT id, name, parent_id FROM projects WHERE id IN (${placeholder})`
      ).all(...needNameIds.map(k => parseInt(k)));
      for (const row of rows) {
        projectInfoMap[row.id] = {
          name: row.name,
          parent_id: row.parent_id ? parseInt(row.parent_id) : null
        };
      }
      for (const k of needNameIds) {
        if (projectInfoMap[k]._autoParent || !projectInfoMap[k].name) {
          projectInfoMap[k].name = '项目工作';
        }
      }
    } catch (e) {
      for (const k of needNameIds) {
        if (projectInfoMap[k]._autoParent || !projectInfoMap[k].name) {
          projectInfoMap[k].name = '项目工作';
        }
      }
    }
  }

  // 3) 一级项目按照 projects 表顺序排序
  const parentProjectIds = Object.keys(projectInfoMap)
    .map(k => parseInt(k))
    .filter(id => !projectInfoMap[id].parent_id);

  console.log('[DEBUG] parentProjectIds =', parentProjectIds);
  console.log('[DEBUG] projectInfoMap =', JSON.stringify(projectInfoMap));

  // 根据官方 order 排序（未在 projects 表中的项目放到最后）
  parentProjectIds.sort((a, b) => {
    const orderA = officialProjectOrder[a] !== undefined ? officialProjectOrder[a] : 9999;
    const orderB = officialProjectOrder[b] !== undefined ? officialProjectOrder[b] : 9999;
    return orderA - orderB;
  });

  const result = [];

  parentProjectIds.forEach(parentId => {
    const parentName = projectInfoMap[parentId].name;
    let subProjectIds = Object.keys(projectInfoMap)
      .map(k => parseInt(k))
      .filter(id => projectInfoMap[id].parent_id === parentId);

    // 二级项目也按照 projects 表顺序排序
    subProjectIds.sort((a, b) => {
      const orderA = officialProjectOrder[a] !== undefined ? officialProjectOrder[a] : 9999;
      const orderB = officialProjectOrder[b] !== undefined ? officialProjectOrder[b] : 9999;
      return orderA - orderB;
    });

    // 收集所有属于该一级项目的条目（一级项目自身 + 所有二级项目）
    const allRawItems = items
      .filter(item => {
        const pid = parseInt(item.project_id);
        return pid === parentId || subProjectIds.includes(pid);
      })
      .map(item => {
        const report = reports.find(r => r.id === item.report_id);
        if (!report) {
          console.log('[DEBUG] 未找到报告, item.report_id=', item.report_id, '可用报告IDs=', reports.map(r => r.id).join(','));
          return null;
        }
        const pid = parseInt(item.project_id);
        const isFromSubProject = pid !== parentId;
        const subProjectName = isFromSubProject ? projectInfoMap[pid].name : '';
        const subProjectId = pid;
        const baseContent = cleanContent(item.content);
        return {
          author: report.display_name,
          role_type: report.role_type,
          subProjectId: subProjectId,
          subProjectName: subProjectName,
          content: baseContent
        };
      })
      .filter(Boolean);

    console.log('[DEBUG] 一级项目', parentId, 'allRawItems.length =', allRawItems.length);

    // 按角色分离：产品/UI设计师 → 产品设计块；工程师 → 按二级项目分组
    const productDesignRawItems = allRawItems.filter(item => isProductOrDesignRole(item.role_type));
    const techRawItems = allRawItems.filter(item => isTechRole(item.role_type));

    const sortedItems = [];

    // 1) 产品设计块（扁平列表）：
    //    - 一级项目本身内容 → 排前面
    //    - 具体业务二级项目内容 → 排列表末尾（按二级项目官方顺序）
    if (productDesignRawItems.length > 0) {
      const primaryItems = productDesignRawItems.filter(item => {
        const subName = item.subProjectName || '';
        return !subName || subName === '产品设计';
      });
      const subProjectItems = productDesignRawItems.filter(item => {
        const subName = item.subProjectName || '';
        return subName && subName !== '产品设计';
      });

      // 二级项目内容也按 projects 表顺序排序
      subProjectItems.sort((a, b) => {
        const orderA = officialProjectOrder[a.subProjectId] !== undefined ? officialProjectOrder[a.subProjectId] : 9999;
        const orderB = officialProjectOrder[b.subProjectId] !== undefined ? officialProjectOrder[b.subProjectId] : 9999;
        return orderA - orderB;
      });

      const pdItems = [];
      primaryItems.forEach(item => pdItems.push({ content: item.content }));
      subProjectItems.forEach(item => pdItems.push({ content: item.subProjectName + item.content }));

      sortedItems.push({
        type: 'category',
        name: '产品设计',
        items: pdItems
      });
    }

    // 2) 技术研发块（按二级项目分组）：分类顺序与项目管理列表中二级项目顺序一致
    if (techRawItems.length > 0) {
      // 按照排好序的 subProjectIds 先建桶，确保顺序正确
      const subProjectMap = new Map();
      subProjectIds.forEach(subPid => {
        subProjectMap.set(subPid, []);
      });

      // 区分：在一级项目本身提交的工程师内容（没有 subProjectName）
      // 和 在二级项目下提交的工程师内容
      const techPrimaryItems = techRawItems.filter(i => !i.subProjectName);
      const techSubItems = techRawItems.filter(i => !!i.subProjectName);

      // 把二级项目内容填到对应桶里
      techSubItems.forEach(item => {
        const key = item.subProjectId;
        if (!subProjectMap.has(key)) {
          subProjectMap.set(key, []);
        }
        subProjectMap.get(key).push(item.content);
      });

      // 如果有"一级项目本身"的工程师内容，最前面加一个"技术研发"分类块
      if (techPrimaryItems.length > 0) {
        sortedItems.push({
          type: 'category',
          name: '技术研发',
          items: techPrimaryItems.map(c => ({ content: c.content }))
        });
      }

      // 然后按二级项目官方顺序输出各二级项目分类（只输出有内容的）
      subProjectIds.forEach(subPid => {
        const contentList = subProjectMap.get(subPid);
        if (contentList && contentList.length > 0) {
          sortedItems.push({
            type: 'category',
            name: projectInfoMap[subPid].name,
            items: contentList.map(c => ({ content: c }))
          });
        }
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
    const filename = title || `项目工作周报(${weekRange.startStr}-${weekRange.endStr})`;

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
    const filename = encodeURIComponent(title || `项目工作周报(${weekRange.startStr}-${weekRange.endStr})`);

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
