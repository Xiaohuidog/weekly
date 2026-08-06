const bcrypt = require('bcryptjs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });
const { db } = require('../../config/database');
const { generateToken, verifyRefreshToken } = require('../middleware/auth.middleware');

const loginFailureMap = new Map();

function normalizeLoginCredentials(body) {
  const username = typeof body?.username === 'string' ? body.username.trim() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  return { username, password };
}

function recordLoginFailure(username) {
  const now = Date.now();
  const key = String(username).toLowerCase();
  const record = loginFailureMap.get(key) || { count: 0, windowStart: now, unlockAt: 0 };
  if (record.unlockAt > 0 && now > record.unlockAt) {
    record.count = 0;
    record.unlockAt = 0;
  }
  record.count += 1;
  record.windowStart = now;
  if (record.count >= 5) {
    record.unlockAt = now + 15 * 60 * 1000;
  }
  loginFailureMap.set(key, record);
  return record;
}

function checkLoginLock(username) {
  const key = String(username).toLowerCase();
  const record = loginFailureMap.get(key);
  if (!record || record.unlockAt === 0) return null;
  const now = Date.now();
  if (now < record.unlockAt) {
    return Math.ceil((record.unlockAt - now) / 60000);
  }
  loginFailureMap.delete(key);
  return null;
}

function validatePasswordComplexity(password) {
  if (!password || typeof password !== 'string') return '密码不能为空';
  if (password.length < 8) return '密码至少为8位';
  if (password.length > 32) return '密码最长为32位';
  if (!/[A-Z]/.test(password)) return '密码必须包含大写字母';
  if (!/[a-z]/.test(password)) return '密码必须包含小写字母';
  if (!/[0-9]/.test(password)) return '密码必须包含数字';
  return null;
}

async function login(req, res) {
  try {
    const { username, password } = normalizeLoginCredentials(req.body);

    if (!username || !password) {
      return res.status(400).json({
        error: '请输入账号和密码',
        code: 'AUTH_CREDENTIALS_REQUIRED'
      });
    }

    const lockRemaining = checkLoginLock(username);
    if (lockRemaining !== null) {
      return res.status(429).json({
        error: `账号临时锁定，请 ${lockRemaining} 分钟后重试`,
        code: 'AUTH_ACCOUNT_LOCKED'
      });
    }

    const user = db.prepare('SELECT * FROM users WHERE username = ? AND is_active = 1').get(username);

    if (!user) {
      recordLoginFailure(username);
      return res.status(401).json({ error: '账号或密码错误', code: 'AUTH_CREDENTIALS_INVALID' });
    }

    const isValidPassword = await bcrypt.compare(password, user.password_hash);

    if (!isValidPassword) {
      const record = recordLoginFailure(username);
      const remainingAttempts = Math.max(0, 5 - record.count);
      return res.status(401).json({
        error: remainingAttempts > 0 ? `账号或密码错误（剩余尝试次数：${remainingAttempts}）` : '账号或密码错误',
        code: 'AUTH_CREDENTIALS_INVALID'
      });
    }

    loginFailureMap.delete(String(username).toLowerCase());

    const { accessToken, refreshToken, accessTokenExpiresIn } = generateToken(user);

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 30 * 24 * 60 * 60 * 1000,
      sameSite: 'strict'
    });

    res.json({
      token: accessToken,
      token_type: 'Bearer',
      expires_in: accessTokenExpiresIn,
      first_login: user.first_login === 1,
      user: {
        id: user.id,
        username: user.username,
        display_name: user.display_name,
        role_type: user.role_type,
        is_admin: user.is_admin
      }
    });
  } catch (error) {
    res.status(500).json({ error: '登录失败', code: 'AUTH_LOGIN_FAILED' });
  }
}

async function refreshToken(req, res) {
  try {
    const refreshToken = req.cookies.refreshToken;
    
    if (!refreshToken) {
      return res.status(401).json({ error: '缺少refresh token', code: 'NO_REFRESH_TOKEN' });
    }

    const decoded = await verifyRefreshToken(refreshToken);
    const user = db.prepare('SELECT * FROM users WHERE id = ? AND is_active = 1').get(decoded.id);

    if (!user) {
      return res.status(401).json({ error: '用户不存在', code: 'USER_NOT_FOUND' });
    }

    const { accessToken, refreshToken: newRefreshToken, accessTokenExpiresIn } = generateToken(user);

    res.cookie('refreshToken', newRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      sameSite: 'strict'
    });

    res.json({
      token: accessToken,
      token_type: 'Bearer',
      expires_in: accessTokenExpiresIn,
      user: {
        id: user.id,
        username: user.username,
        display_name: user.display_name,
        role_type: user.role_type,
        is_admin: user.is_admin
      }
    });
  } catch (error) {
    res.clearCookie('refreshToken');
    res.status(401).json({ error: 'refresh token无效', code: 'INVALID_REFRESH_TOKEN' });
  }
}

function profile(req, res) {
  try {
    const user = db.prepare(
      'SELECT id, username, display_name, role_type, is_admin, is_active, first_login, created_at, updated_at FROM users WHERE id = ?'
    ).get(req.user.id);

    if (!user) {
      return res.status(404).json({ error: '用户不存在' });
    }

    res.json({ user });
  } catch (error) {
    res.status(500).json({ error: '获取用户信息失败' });
  }
}

async function changePassword(req, res) {
  try {
    const { old_password, new_password, confirm_password } = req.body;

    if (!old_password || !new_password || !confirm_password) {
      return res.status(400).json({ error: '请填写完整的密码信息' });
    }

    const complexityError = validatePasswordComplexity(new_password);
    if (complexityError) {
      return res.status(400).json({ error: complexityError });
    }

    if (new_password !== confirm_password) {
      return res.status(400).json({ error: '两次输入的新密码不一致' });
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    if (!user) {
      return res.status(404).json({ error: '用户不存在' });
    }

    const isValidPassword = await bcrypt.compare(old_password, user.password_hash);
    if (!isValidPassword) {
      return res.status(400).json({ error: '原密码错误' });
    }

    const passwordHash = await bcrypt.hash(new_password, 10);
    db.prepare('UPDATE users SET password_hash = ?, first_login = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run(passwordHash, req.user.id);

    res.clearCookie('refreshToken');
    res.json({ message: '密码修改成功' });
  } catch (error) {
    res.status(500).json({ error: '密码修改失败' });
  }
}

function logout(req, res) {
  res.clearCookie('refreshToken');
  res.json({ message: '退出成功' });
}

module.exports = {
  login,
  refreshToken,
  profile,
  changePassword,
  logout
};
