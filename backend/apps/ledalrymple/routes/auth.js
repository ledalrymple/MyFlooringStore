const express = require('express');
const bcrypt = require('bcryptjs');
const { getUserModel } = require('../models/User');
const { getHouseholdModel } = require('../models/Household');
const { getGroupModel } = require('../models/Group');
const { getThemeModel } = require('../models/Theme');
const { signToken, setAuthCookie, clearAuthCookie, requireAuth } = require('../middleware/auth');

const router = express.Router();

const defaultThemeTokens = {
  'color-bg': '#0f172a',
  'color-surface': '#111c35',
  'color-text': '#e2e8f0',
  'color-muted': '#94a3b8',
  'color-primary': '#38bdf8',
  'color-accent': '#facc15',
  'color-border': '#1e293b',
};

router.post('/register', async (req, res) => {
  const { email, password, name } = req.body || {};
  if (!email || !password || !name) {
    return res.status(400).json({ message: 'Name, email, and password are required.' });
  }
  const User = getUserModel();
  const existing = await User.countDocuments();
  if (existing > 0) {
    return res.status(403).json({ message: 'Registration is closed. Owner must invite users.' });
  }
  const emailLower = String(email).toLowerCase().trim();
  const existingUser = await User.findOne({ email: emailLower });
  if (existingUser) {
    return res.status(409).json({ message: 'Email already in use.' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const Household = getHouseholdModel();
  const Group = getGroupModel();
  const Theme = getThemeModel();

  const household = await Household.create({ name: 'Ledalrymple Household' });
  const everyoneGroup = await Group.create({
    householdId: household._id,
    name: 'Everyone',
    type: 'everyone',
  });
  const theme = await Theme.create({
    householdId: household._id,
    name: 'Default Night Sky',
    tokens: defaultThemeTokens,
    isDefault: true,
  });

  const user = await User.create({
    householdId: household._id,
    email: emailLower,
    passwordHash,
    name,
    role: 'owner',
    isLiveIn: true,
    themeId: theme._id,
  });

  household.everyoneGroupId = everyoneGroup._id;
  household.createdBy = user._id;
  household.updatedBy = user._id;
  await household.save();

  const token = signToken(user);
  setAuthCookie(res, token);

  res.json({
    user: {
      id: user._id,
      email: user.email,
      name: user.name,
      role: user.role,
      isLiveIn: user.isLiveIn,
      householdId: user.householdId,
      themeId: user.themeId,
    },
  });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }
  const User = getUserModel();
  const user = await User.findOne({ email: String(email).toLowerCase().trim() });
  if (!user) return res.status(401).json({ message: 'Invalid credentials.' });
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ message: 'Invalid credentials.' });
  user.lastLoginAt = new Date();
  await user.save();

  const token = signToken(user);
  setAuthCookie(res, token);
  res.json({
    user: {
      id: user._id,
      email: user.email,
      name: user.name,
      role: user.role,
      isLiveIn: user.isLiveIn,
      householdId: user.householdId,
      themeId: user.themeId,
    },
  });
});

router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, async (req, res) => {
  const user = req.ledalUser;
  const Household = getHouseholdModel();
  const Theme = getThemeModel();
  const household = await Household.findById(user.householdId);
  const theme = user.themeId ? await Theme.findById(user.themeId) : null;
  res.json({
    user: {
      id: user._id,
      email: user.email,
      name: user.name,
      role: user.role,
      isLiveIn: user.isLiveIn,
      householdId: user.householdId,
      themeId: user.themeId,
      notificationPrefs: user.notificationPrefs,
    },
    household,
    theme,
  });
});

module.exports = router;
