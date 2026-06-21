const bcrypt = require('bcryptjs');
const { db } = require('../../config/database');

function validatePasswordComplexity(password) {
  if (!password || typeof password !== 'string') return '密码不能为空';
  if (password.length < 8) return '密码至少为8位';
  if (password.length > 32) return '密码最长为32位';
  if (!/[A-Z]/.test(password)) return '密码必须包含大写字母';
  if (!/[a-z]/.test(password)) return '密码必须包含小写字母';
  if (!/[0-9]/.test(password)) return '密码必须包含数字';
  return null;
}

async function getAllUsers(req, res) {
  try {
    const users = db.prepare(`
      SELECT id, username, display_name, role_type, is_admin, is_active, first_login, created_at, updated_at
      FROM users
      ORDER BY created_at DESC
    `).all();
    
    res.json({ users });
  } catch (error) {
    res.status(500).json({ error: '获取用户列表失败' });
  }
}

async function createUser(req, res) {
  try {
    const { username, password, display_name, role_type, is_admin } = req.body;

    if (!username || !password || !display_name) {
      return res.status(400).json({ error: '请填写完整信息' });
    }

    const complexityError = validatePasswordComplexity(password);
    if (complexityError) {
      return res.status(400).json({ error: complexityError });
    }

    const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (existing) {
      return res.status(400).json({ error: '账号已存在' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const insert = db.prepare(`
      INSERT INTO users (username, password_hash, display_name, role_type, is_admin, first_login)
      VALUES (?, ?, ?, ?, ?, 1)
    `);

    const result = insert.run(username, passwordHash, display_name, role_type || 'dev_engineer', is_admin ? 1 : 0);

    res.status(201).json({
      id: result.lastInsertRowid,
      username,
      display_name,
      role_type: role_type || 'dev_engineer',
      is_admin: is_admin ? 1 : 0
    });
  } catch (error) {
    res.status(500).json({ error: '创建用户失败' });
  }
}

async function updateUser(req, res) {
  try {
    const { id } = req.params;
    const { username, display_name, role_type, is_admin, is_active } = req.body;

    const user = db.prepare('SELECT id, username, is_admin FROM users WHERE id = ?').get(id);
    if (!user) {
      return res.status(404).json({ error: '用户不存在' });
    }

    if (user.username === 'laodeng' && username && username !== user.username) {
      return res.status(400).json({ error: '该账号名称不能修改' });
    }

    if (username && username !== user.username) {
      const existing = db.prepare('SELECT id FROM users WHERE username = ? AND id != ?').get(username, id);
      if (existing) {
        return res.status(400).json({ error: '账号已存在' });
      }
    }

    const finalUsername = username || user.username;

    let finalIsActive = is_active ? 1 : 0;
    
    if (user.is_admin === 1) {
      const adminCount = db.prepare('SELECT COUNT(*) as count FROM users WHERE is_admin = 1 AND id != ?').get(id).count;
      if (adminCount === 0) {
        finalIsActive = 1;
      }
    }

    const update = db.prepare(`
      UPDATE users SET username = ?, display_name = ?, role_type = ?, is_admin = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);

    update.run(finalUsername, display_name, role_type, is_admin ? 1 : 0, finalIsActive, id);

    res.json({ message: '更新成功' });
  } catch (error) {
    res.status(500).json({ error: '更新用户失败' });
  }
}

async function deleteUser(req, res) {
  try {
    const { id } = req.params;

    const user = db.prepare('SELECT id, username FROM users WHERE id = ?').get(id);
    if (!user) {
      return res.status(404).json({ error: '用户不存在' });
    }

    if (user.username === 'laodeng') {
      return res.status(400).json({ error: '该账号不能删除' });
    }

    const hasReports = db.prepare('SELECT id FROM weekly_reports WHERE user_id = ?').get(id);
    if (hasReports) {
      return res.status(400).json({ error: '该用户存在周报记录，无法删除' });
    }

    db.prepare('DELETE FROM users WHERE id = ?').run(id);

    res.json({ message: '删除成功' });
  } catch (error) {
    res.status(500).json({ error: '删除用户失败' });
  }
}

async function resetPassword(req, res) {
  try {
    const { id } = req.params;
    const { password } = req.body;

    if (!password) {
      return res.status(400).json({ error: '请提供新密码' });
    }

    const complexityError = validatePasswordComplexity(password);
    if (complexityError) {
      return res.status(400).json({ error: complexityError });
    }

    const user = db.prepare('SELECT id FROM users WHERE id = ?').get(id);
    if (!user) {
      return res.status(404).json({ error: '用户不存在' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    db.prepare('UPDATE users SET password_hash = ?, first_login = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run(passwordHash, id);

    res.json({ message: '密码重置成功，用户下次登录后将使用新密码' });
  } catch (error) {
    res.status(500).json({ error: '密码重置失败' });
  }
}

module.exports = {
  getAllUsers,
  createUser,
  updateUser,
  deleteUser,
  resetPassword
};