const jwt = require('jsonwebtoken');
const { getUserModel } = require('../models/User');

const cookieName = () => process.env.LEDAL_COOKIE_NAME || 'ledalrymple_token';
const jwtSecret = () => process.env.LEDAL_JWT_SECRET || process.env.JWT_SECRET || 'change_me';

const signToken = user => {
  const payload = { id: user._id, role: user.role, householdId: user.householdId };
  return jwt.sign(payload, jwtSecret(), { expiresIn: '7d' });
};

const setAuthCookie = (res, token) => {
  const isProd = process.env.NODE_ENV === 'production';
  res.cookie(cookieName(), token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
};

const clearAuthCookie = res => {
  res.clearCookie(cookieName());
};

const requireAuth = async (req, res, next) => {
  try {
    const token = req.cookies?.[cookieName()];
    if (!token) return res.status(401).json({ message: 'Unauthorized' });
    const decoded = jwt.verify(token, jwtSecret());
    const User = getUserModel();
    const user = await User.findById(decoded.id);
    if (!user) return res.status(401).json({ message: 'Unauthorized' });
    req.ledalUser = user;
    next();
  } catch (err) {
    res.status(401).json({ message: 'Unauthorized' });
  }
};

const optionalAuth = async (req, res, next) => {
  try {
    const token = req.cookies?.[cookieName()];
    if (!token) return next();
    const decoded = jwt.verify(token, jwtSecret());
    const User = getUserModel();
    const user = await User.findById(decoded.id);
    if (user) req.ledalUser = user;
    next();
  } catch (err) {
    next();
  }
};

const requireRole = (...roles) => (req, res, next) => {
  if (!req.ledalUser) return res.status(401).json({ message: 'Unauthorized' });
  if (!roles.includes(req.ledalUser.role)) return res.status(403).json({ message: 'Forbidden' });
  next();
};

const requireLiveIn = (req, res, next) => {
  if (!req.ledalUser) return res.status(401).json({ message: 'Unauthorized' });
  if (!req.ledalUser.isLiveIn && req.ledalUser.role !== 'owner') {
    return res.status(403).json({ message: 'Live-in access only' });
  }
  next();
};

module.exports = {
  signToken,
  setAuthCookie,
  clearAuthCookie,
  requireAuth,
  optionalAuth,
  requireRole,
  requireLiveIn,
};
