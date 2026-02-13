const express = require('express');
const bcrypt = require('bcryptjs');
const { getUserModel } = require('../models/User');
const { getThemeModel } = require('../models/Theme');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth, requireRole('owner'));

router.get('/', async (req, res) => {
  const User = getUserModel();
  const users = await User.find({ householdId: req.ledalUser.householdId }).select('-passwordHash');
  res.json(users);
});

router.post('/', async (req, res) => {
  const { email, password, name, role, isLiveIn } = req.body || {};
  if (!email || !password || !name) {
    return res.status(400).json({ message: 'Name, email, and password are required.' });
  }
  const User = getUserModel();
  const existing = await User.findOne({ email: String(email).toLowerCase().trim() });
  if (existing) return res.status(409).json({ message: 'Email already in use.' });
  const Theme = getThemeModel();
  const defaultTheme = await Theme.findOne({ householdId: req.ledalUser.householdId, isDefault: true });
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    householdId: req.ledalUser.householdId,
    email: String(email).toLowerCase().trim(),
    passwordHash,
    name,
    role: role || 'family',
    isLiveIn: isLiveIn !== false,
    themeId: defaultTheme?._id,
    createdBy: req.ledalUser._id,
  });
  res.status(201).json({ id: user._id });
});

router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const updates = { ...req.body, updatedBy: req.ledalUser._id };
  delete updates.password;
  delete updates.passwordHash;
  const User = getUserModel();
  const user = await User.findOneAndUpdate(
    { _id: id, householdId: req.ledalUser.householdId },
    updates,
    { new: true }
  ).select('-passwordHash');
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json(user);
});

router.post('/:id/reset-password', async (req, res) => {
  const { id } = req.params;
  const { password } = req.body || {};
  if (!password) return res.status(400).json({ message: 'Password required' });
  const passwordHash = await bcrypt.hash(password, 10);
  const User = getUserModel();
  const user = await User.findOneAndUpdate(
    { _id: id, householdId: req.ledalUser.householdId },
    { passwordHash, updatedBy: req.ledalUser._id },
    { new: true }
  ).select('-passwordHash');
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json({ ok: true });
});

router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  if (String(id) === String(req.ledalUser._id)) {
    return res.status(400).json({ message: 'Owner cannot delete self.' });
  }
  const User = getUserModel();
  const user = await User.findOneAndDelete({ _id: id, householdId: req.ledalUser.householdId });
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json({ ok: true });
});

module.exports = router;
