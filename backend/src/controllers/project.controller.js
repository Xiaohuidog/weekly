const { db } = require('../../config/database');

function getProjects(req, res) {
  try {
    const projects = db.prepare(`
      SELECT id, name, parent_id, is_active, created_at, created_by
      FROM projects
      WHERE is_active = 1
      ORDER BY parent_id NULLS FIRST, created_at ASC
    `).all();

    const tree = buildTree(projects);
    res.json({ projects: tree });
  } catch (error) {
    res.status(500).json({ error: '获取项目列表失败' });
  }
}

function buildTree(projects) {
  const map = {};
  const roots = [];

  projects.forEach(project => {
    map[project.id] = { ...project, children: [] };
  });

  projects.forEach(project => {
    if (project.parent_id) {
      if (map[project.parent_id]) {
        map[project.parent_id].children.push(map[project.id]);
      }
    } else {
      roots.push(map[project.id]);
    }
  });

  return roots;
}

async function createProject(req, res) {
  try {
    const { name, parent_id } = req.body;
    const userId = req.user.id;
    const userIsAdmin = req.user.is_admin === 1;

    if (!name) {
      return res.status(400).json({ error: '请输入项目名称' });
    }

    if (parent_id) {
      const parent = db.prepare('SELECT id, parent_id, created_by FROM projects WHERE id = ?').get(parent_id);
      if (!parent) {
        return res.status(400).json({ error: '父项目不存在' });
      }
      if (parent.parent_id) {
        return res.status(400).json({ error: '项目层级最多支持两级' });
      }
      if (!userIsAdmin && parent.created_by !== userId) {
        return res.status(403).json({ error: '无权限在该项目下添加子项目' });
      }
    }

    const existing = db.prepare(`
      SELECT id FROM projects WHERE name = ? AND is_active = 1
    `).get(name);

    if (existing) {
      return res.status(400).json({ error: '项目名称已存在' });
    }

    const insert = db.prepare(`
      INSERT INTO projects (name, parent_id, created_by)
      VALUES (?, ?, ?)
    `);

    const result = insert.run(name, parent_id || null, userId);

    res.status(201).json({
      id: result.lastInsertRowid,
      name,
      parent_id: parent_id || null,
      created_by: userId
    });
  } catch (error) {
    res.status(500).json({ error: '创建项目失败' });
  }
}

async function updateProject(req, res) {
  try {
    const { id } = req.params;
    const { name } = req.body;
    const userId = req.user.id;
    const userIsAdmin = req.user.is_admin === 1;

    const project = db.prepare('SELECT id, created_by FROM projects WHERE id = ?').get(id);
    if (!project) {
      return res.status(404).json({ error: '项目不存在' });
    }

    if (!userIsAdmin && project.created_by !== userId) {
      return res.status(403).json({ error: '无权限修改该项目' });
    }

    const existing = db.prepare(`
      SELECT id FROM projects WHERE name = ? AND is_active = 1 AND id != ?
    `).get(name, id);

    if (existing) {
      return res.status(400).json({ error: '项目名称已存在' });
    }

    db.prepare('UPDATE projects SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run(name, id);

    res.json({ message: '更新成功' });
  } catch (error) {
    res.status(500).json({ error: '更新项目失败' });
  }
}

async function deleteProject(req, res) {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const userIsAdmin = req.user.is_admin === 1;

    const project = db.prepare('SELECT id, created_by FROM projects WHERE id = ?').get(id);
    if (!project) {
      return res.status(404).json({ error: '项目不存在' });
    }

    if (!userIsAdmin && project.created_by !== userId) {
      return res.status(403).json({ error: '无权限删除该项目' });
    }

    const hasChildren = db.prepare('SELECT id FROM projects WHERE parent_id = ?').get(id);
    if (hasChildren) {
      return res.status(400).json({ error: '请先删除子项目' });
    }

    const hasReports = db.prepare('SELECT id FROM report_items WHERE project_id = ?').get(id);
    if (hasReports) {
      return res.status(400).json({ error: '该项目存在周报引用，无法删除' });
    }

    db.prepare('UPDATE projects SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run(id);

    res.json({ message: '删除成功' });
  } catch (error) {
    res.status(500).json({ error: '删除项目失败' });
  }
}

module.exports = {
  getProjects,
  createProject,
  updateProject,
  deleteProject
};