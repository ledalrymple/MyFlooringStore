const express = require('express');
const { getGroceryListModel } = require('../models/GroceryList');
const { getGroceryItemModel } = require('../models/GroceryItem');
const { requireAuth, requireLiveIn } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth, requireLiveIn);

router.get('/lists', async (req, res) => {
  const GroceryList = getGroceryListModel();
  const lists = await GroceryList.find({ householdId: req.ledalUser.householdId }).sort({ createdAt: -1 });
  res.json(lists);
});

router.post('/lists', async (req, res) => {
  const { name } = req.body || {};
  if (!name) return res.status(400).json({ message: 'Name required' });
  const GroceryList = getGroceryListModel();
  const list = await GroceryList.create({
    householdId: req.ledalUser.householdId,
    name,
    createdBy: req.ledalUser._id,
  });
  res.status(201).json(list);
});

router.put('/lists/:id', async (req, res) => {
  const GroceryList = getGroceryListModel();
  const list = await GroceryList.findOneAndUpdate(
    { _id: req.params.id, householdId: req.ledalUser.householdId },
    { ...req.body, updatedBy: req.ledalUser._id },
    { new: true }
  );
  if (!list) return res.status(404).json({ message: 'Not found' });
  res.json(list);
});

router.delete('/lists/:id', async (req, res) => {
  const GroceryList = getGroceryListModel();
  const GroceryItem = getGroceryItemModel();
  const list = await GroceryList.findOneAndDelete({ _id: req.params.id, householdId: req.ledalUser.householdId });
  if (!list) return res.status(404).json({ message: 'Not found' });
  await GroceryItem.deleteMany({ listId: list._id, householdId: req.ledalUser.householdId });
  res.json({ ok: true });
});

router.get('/items', async (req, res) => {
  const { listId } = req.query;
  const GroceryItem = getGroceryItemModel();
  const filter = { householdId: req.ledalUser.householdId };
  if (listId) filter.listId = listId;
  const items = await GroceryItem.find(filter).sort({ createdAt: -1 });
  res.json(items);
});

router.post('/items', async (req, res) => {
  const { listId, name, quantity, unit } = req.body || {};
  if (!listId || !name) return res.status(400).json({ message: 'List and name required' });
  const GroceryItem = getGroceryItemModel();
  const item = await GroceryItem.create({
    householdId: req.ledalUser.householdId,
    listId,
    name,
    quantity,
    unit,
    createdBy: req.ledalUser._id,
  });
  res.status(201).json(item);
});

router.put('/items/:id', async (req, res) => {
  const GroceryItem = getGroceryItemModel();
  const item = await GroceryItem.findOneAndUpdate(
    { _id: req.params.id, householdId: req.ledalUser.householdId },
    { ...req.body, updatedBy: req.ledalUser._id },
    { new: true }
  );
  if (!item) return res.status(404).json({ message: 'Not found' });
  res.json(item);
});

router.post('/items/:id/toggle', async (req, res) => {
  const GroceryItem = getGroceryItemModel();
  const item = await GroceryItem.findOne({ _id: req.params.id, householdId: req.ledalUser.householdId });
  if (!item) return res.status(404).json({ message: 'Not found' });
  item.purchased = !item.purchased;
  item.purchasedAt = item.purchased ? new Date() : null;
  item.updatedBy = req.ledalUser._id;
  await item.save();
  res.json(item);
});

router.delete('/items/:id', async (req, res) => {
  const GroceryItem = getGroceryItemModel();
  const item = await GroceryItem.findOneAndDelete({ _id: req.params.id, householdId: req.ledalUser.householdId });
  if (!item) return res.status(404).json({ message: 'Not found' });
  res.json({ ok: true });
});

module.exports = router;
