const express = require('express');
const { getThemeModel } = require('../models/Theme');
const { getUserModel } = require('../models/User');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  const Theme = getThemeModel();
  const themes = await Theme.find({ householdId: req.ledalUser.householdId }).sort({ createdAt: -1 });
  res.json(themes);
});

router.post('/', requireAuth, requireRole('owner'), async (req, res) => {
  const { name, tokens, isDefault } = req.body || {};
  if (!name) return res.status(400).json({ message: 'Name required' });
  const Theme = getThemeModel();
  if (isDefault) {
    await Theme.updateMany({ householdId: req.ledalUser.householdId }, { isDefault: false });
  }
  const theme = await Theme.create({
    householdId: req.ledalUser.householdId,
    name,
    tokens: tokens || {},
    isDefault: !!isDefault,
    createdBy: req.ledalUser._id,
  });
  res.status(201).json(theme);
});

router.put('/:id', requireAuth, requireRole('owner'), async (req, res) => {
  const { isDefault } = req.body || {};
  const Theme = getThemeModel();
  if (isDefault) {
    await Theme.updateMany({ householdId: req.ledalUser.householdId }, { isDefault: false });
  }
  const theme = await Theme.findOneAndUpdate(
    { _id: req.params.id, householdId: req.ledalUser.householdId },
    { ...req.body, updatedBy: req.ledalUser._id },
    { new: true }
  );
  if (!theme) return res.status(404).json({ message: 'Not found' });
  res.json(theme);
});

router.delete('/:id', requireAuth, requireRole('owner'), async (req, res) => {
  const Theme = getThemeModel();
  const theme = await Theme.findOneAndDelete({ _id: req.params.id, householdId: req.ledalUser.householdId });
  if (!theme) return res.status(404).json({ message: 'Not found' });
  res.json({ ok: true });
});

router.post('/select/:id', requireAuth, async (req, res) => {
  const Theme = getThemeModel();
  const User = getUserModel();
  const theme = await Theme.findOne({ _id: req.params.id, householdId: req.ledalUser.householdId });
  if (!theme) return res.status(404).json({ message: 'Not found' });
  await User.findByIdAndUpdate(req.ledalUser._id, { themeId: theme._id, updatedBy: req.ledalUser._id });
  res.json({ ok: true });
});

module.exports = router;
