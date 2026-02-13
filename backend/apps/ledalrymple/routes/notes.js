const express = require('express');
const { getNoteModel } = require('../models/Note');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

const canAccessHousehold = user => user.isLiveIn || user.role === 'owner';

router.get('/', async (req, res) => {
  const { type } = req.query;
  const user = req.ledalUser;
  const Note = getNoteModel();
  let query = {};

  if (type === 'household') {
    if (!canAccessHousehold(user)) return res.status(403).json({ message: 'Live-in access only' });
    query = { type: 'household', householdId: user.householdId };
  } else if (type === 'personal') {
    query = { type: 'personal', ownerId: user._id };
  } else {
    if (canAccessHousehold(user)) {
      query = { $or: [{ type: 'personal', ownerId: user._id }, { type: 'household', householdId: user.householdId }] };
    } else {
      query = { type: 'personal', ownerId: user._id };
    }
  }

  const notes = await Note.find(query).sort({ updatedAt: -1 });
  res.json(notes);
});

router.post('/', async (req, res) => {
  const { type, title, body, checklist } = req.body || {};
  const user = req.ledalUser;
  const isHousehold = type === 'household';
  if (isHousehold && !canAccessHousehold(user)) {
    return res.status(403).json({ message: 'Live-in access only' });
  }
  const Note = getNoteModel();
  const note = await Note.create({
    householdId: user.householdId,
    ownerId: user._id,
    type: isHousehold ? 'household' : 'personal',
    title,
    body,
    checklist: Array.isArray(checklist) ? checklist : [],
    createdBy: user._id,
  });
  res.status(201).json(note);
});

router.put('/:id', async (req, res) => {
  const Note = getNoteModel();
  const user = req.ledalUser;
  const note = await Note.findOne({ _id: req.params.id, householdId: user.householdId });
  if (!note) return res.status(404).json({ message: 'Not found' });

  if (note.type === 'personal') {
    if (user.role !== 'owner' && String(note.ownerId) !== String(user._id)) {
      return res.status(403).json({ message: 'Forbidden' });
    }
  }

  if (note.type === 'household' && !canAccessHousehold(user)) {
    return res.status(403).json({ message: 'Live-in access only' });
  }

  Object.assign(note, req.body, { updatedBy: user._id });
  await note.save();
  res.json(note);
});

router.post('/:id/checklist/:itemId/toggle', async (req, res) => {
  const Note = getNoteModel();
  const user = req.ledalUser;
  const note = await Note.findOne({ _id: req.params.id, householdId: user.householdId });
  if (!note) return res.status(404).json({ message: 'Not found' });

  if (note.type === 'personal') {
    if (user.role !== 'owner' && String(note.ownerId) !== String(user._id)) {
      return res.status(403).json({ message: 'Forbidden' });
    }
  }

  if (note.type === 'household' && !canAccessHousehold(user)) {
    return res.status(403).json({ message: 'Live-in access only' });
  }

  const item = note.checklist.id(req.params.itemId);
  if (!item) return res.status(404).json({ message: 'Checklist item not found' });
  item.done = !item.done;
  item.doneAt = item.done ? new Date() : null;
  note.updatedBy = user._id;
  await note.save();
  res.json(note);
});

router.delete('/:id', async (req, res) => {
  const Note = getNoteModel();
  const user = req.ledalUser;
  const note = await Note.findOne({ _id: req.params.id, householdId: user.householdId });
  if (!note) return res.status(404).json({ message: 'Not found' });

  if (note.type === 'personal') {
    if (user.role !== 'owner' && String(note.ownerId) !== String(user._id)) {
      return res.status(403).json({ message: 'Forbidden' });
    }
  }

  if (note.type === 'household' && !canAccessHousehold(user)) {
    return res.status(403).json({ message: 'Live-in access only' });
  }

  await note.deleteOne();
  res.json({ ok: true });
});

module.exports = router;
