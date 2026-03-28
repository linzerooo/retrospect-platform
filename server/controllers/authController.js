const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { User } = require('../models');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
const JWT_REFRESH_EXPIRES_IN = '30d';

function toPublicUser(doc) {
  if (!doc) return null;
  const obj = doc.toObject ? doc.toObject() : doc;
  delete obj.password;
  return obj;
}

function signTokens(userId) {
  const accessToken = jwt.sign({ id: userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
  const refreshToken = jwt.sign({ id: userId, type: 'refresh' }, JWT_SECRET, {
    expiresIn: JWT_REFRESH_EXPIRES_IN,
  });
  const decoded = jwt.decode(accessToken);
  return {
    accessToken,
    refreshToken,
    expiresIn: decoded.exp - Math.floor(Date.now() / 1000),
  };
}

async function register(req, res) {
  try {
    const { email, password, name, avatar } = req.body;
    if (!email || !password || !name) {
      return res.status(422).json({ message: 'Email, password and name are required', errors: [] });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters', errors: [] });
    }
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(400).json({ message: 'Email already registered', errors: [] });
    }
    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({
      email: email.toLowerCase(),
      password: hashed,
      name: name.trim(),
      avatar: avatar || '',
    });
    const tokens = signTokens(user._id);
    const publicUser = toPublicUser(user);
    return res.status(201).json({
      user: publicUser,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn,
    });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(422).json({
        message: 'Validation failed',
        errors: Object.values(err.errors).map((e) => e.message),
      });
    }
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function login(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(422).json({ message: 'Email and password are required', errors: [] });
    }
    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password', errors: [] });
    }
    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(401).json({ message: 'Invalid email or password', errors: [] });
    }
    user.lastLoginAt = new Date();
    await user.save({ validateBeforeSave: false });
    const tokens = signTokens(user._id);
    const publicUser = toPublicUser(user);
    return res.status(200).json({
      user: publicUser,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function me(req, res) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(401).json({ message: 'User not found', errors: [] });
    }
    return res.status(200).json(toPublicUser(user));
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function logout(req, res) {
  return res.status(200).json({ message: 'Logged out successfully' });
}

async function refreshToken(req, res) {
  try {
    const refreshToken = req.body.refreshToken || req.headers['x-refresh-token'];
    if (!refreshToken) {
      return res.status(401).json({ message: 'Refresh token required', errors: [] });
    }
    const decoded = jwt.verify(refreshToken, JWT_SECRET);
    if (decoded.type !== 'refresh') {
      return res.status(401).json({ message: 'Invalid refresh token', errors: [] });
    }
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ message: 'User not found', errors: [] });
    }
    const tokens = signTokens(user._id);
    const publicUser = toPublicUser(user);
    return res.status(200).json({
      user: publicUser,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn,
    });
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired refresh token', errors: [] });
  }
}

async function forgotPassword(req, res) {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(422).json({ message: 'Email is required', errors: [] });
    }
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({ message: 'User with this email not found', errors: [] });
    }
    // В реальном приложении: сгенерировать токен, сохранить, отправить письмо
    return res.status(200).json({ message: 'If this email exists, you will receive reset instructions' });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

async function resetPassword(req, res) {
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword) {
      return res.status(400).json({ message: 'Token and newPassword are required', errors: [] });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters', errors: [] });
    }
    // В реальном приложении: проверить токен из БД/кэша
    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch {
      return res.status(400).json({ message: 'Invalid or expired token', errors: [] });
    }
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired token', errors: [] });
    }
    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();
    return res.status(200).json({ message: 'Password updated successfully' });
  } catch (err) {
    return res.status(500).json({ message: err.message || 'Server error', errors: [] });
  }
}

module.exports = {
  register,
  login,
  me,
  logout,
  refreshToken,
  forgotPassword,
  resetPassword,
};
