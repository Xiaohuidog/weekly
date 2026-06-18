const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });
const { db } = require('../../config/database');
const { generateToken, verifyRefreshToken } = require('../middleware/auth.middleware');

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = '24h';

async function login(req, res) {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: '请输入账号和密码' });
    }

    const user = db.prepare('SELECT * FROM users WHERE username = ? AND is_active = 1').get(username);

    if (!user) {
      return res.status(401).json({ error: '账号或密码错误' });
    }

    const isValidPassword = await bcrypt.compare(password, user.password_hash);

    if (!isValidPassword) {
      return res.status(401).json({ error: '账号或密码错误' });
    }

    const { accessToken, refreshToken } = generateToken(user);

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      sameSite: 'strict'
    });

    res.json({
      token: accessToken,
      user: {
        id: user.id,
        username: user.username,
        display_name: user.display_name,
        role_type: user.role_type,
        is_admin: user.is_admin
      }
    });
  } catch (error) {
    res.status(500).json({ error: '登录失败' });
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

    const { accessToken, refreshToken: newRefreshToken } = generateToken(user);

    res.cookie('refreshToken', newRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      sameSite: 'strict'
    });

    res.json({
      token: accessToken,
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
  res.json({ user: req.user });
}

function logout(req, res) {
  res.clearCookie('refreshToken');
  res.json({ message: '退出成功' });
}

module.exports = {
  login,
  refreshToken,
  profile,
  logout
};