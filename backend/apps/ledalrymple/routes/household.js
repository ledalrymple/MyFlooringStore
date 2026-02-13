const express = require('express');
const { getHouseholdModel } = require('../models/Household');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  const Household = getHouseholdModel();
  const household = await Household.findById(req.ledalUser.householdId);
  if (!household) return res.status(404).json({ message: 'Not found' });
  res.json(household);
});

router.put('/', requireAuth, requireRole('owner'), async (req, res) => {
  const Household = getHouseholdModel();
  const updates = { ...req.body, updatedBy: req.ledalUser._id };
  const household = await Household.findByIdAndUpdate(req.ledalUser.householdId, updates, { new: true });
  res.json(household);
});

module.exports = router;
