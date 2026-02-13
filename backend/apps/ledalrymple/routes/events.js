const express = require('express');
const { getEventModel } = require('../models/Event');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

router.get('/', async (req, res) => {
  const Event = getEventModel();
  const user = req.ledalUser;
  let query = { householdId: user.householdId };

  if (user.role !== 'owner') {
    const visibilityFilter = [{ visibility: 'everyone' }];
    if (user.isLiveIn) visibilityFilter.push({ visibility: 'livein' });
    visibilityFilter.push({ visibility: 'private', createdBy: user._id });
    query = { $and: [query, { $or: visibilityFilter }] };
  }

  const events = await Event.find(query).sort({ start: 1 });
  res.json(events);
});

router.post('/', async (req, res) => {
  const { title, start, end, visibility, description, location } = req.body || {};
  if (!title || !start) return res.status(400).json({ message: 'Title and start are required.' });
  const user = req.ledalUser;
  const vis = visibility || 'everyone';
  if (vis === 'livein' && !user.isLiveIn && user.role !== 'owner') {
    return res.status(403).json({ message: 'Live-in access only.' });
  }
  const Event = getEventModel();
  const event = await Event.create({
    householdId: user.householdId,
    title,
    start,
    end,
    visibility: vis,
    description,
    location,
    createdBy: user._id,
  });
  res.status(201).json(event);
});

router.get('/:id', async (req, res) => {
  const Event = getEventModel();
  const user = req.ledalUser;
  const event = await Event.findOne({ _id: req.params.id, householdId: user.householdId });
  if (!event) return res.status(404).json({ message: 'Not found' });

  if (user.role !== 'owner') {
    if (event.visibility === 'everyone') {
      // ok
    } else if (event.visibility === 'livein' && user.isLiveIn) {
      // ok
    } else if (event.visibility === 'private' && String(event.createdBy) === String(user._id)) {
      // ok
    } else {
      return res.status(403).json({ message: 'Forbidden' });
    }
  }

  res.json(event);
});

router.put('/:id', async (req, res) => {
  const Event = getEventModel();
  const user = req.ledalUser;
  const event = await Event.findOne({ _id: req.params.id, householdId: user.householdId });
  if (!event) return res.status(404).json({ message: 'Not found' });
  if (user.role !== 'owner' && String(event.createdBy) !== String(user._id)) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  Object.assign(event, req.body, { updatedBy: user._id });
  await event.save();
  res.json(event);
});

router.delete('/:id', async (req, res) => {
  const Event = getEventModel();
  const user = req.ledalUser;
  const event = await Event.findOne({ _id: req.params.id, householdId: user.householdId });
  if (!event) return res.status(404).json({ message: 'Not found' });
  if (user.role !== 'owner' && String(event.createdBy) !== String(user._id)) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  await event.deleteOne();
  res.json({ ok: true });
});

router.post('/:id/rsvp', async (req, res) => {
  const { status } = req.body || {};
  const Event = getEventModel();
  const user = req.ledalUser;
  const event = await Event.findOne({ _id: req.params.id, householdId: user.householdId });
  if (!event) return res.status(404).json({ message: 'Not found' });

  if (user.role !== 'owner') {
    if (event.visibility === 'everyone') {
      // ok
    } else if (event.visibility === 'livein' && user.isLiveIn) {
      // ok
    } else if (event.visibility === 'private' && String(event.createdBy) === String(user._id)) {
      // ok
    } else {
      return res.status(403).json({ message: 'Forbidden' });
    }
  }

  const existing = event.attendees.find(a => String(a.userId) === String(user._id));
  if (existing) {
    existing.status = status || existing.status;
    existing.respondedAt = new Date();
  } else {
    event.attendees.push({ userId: user._id, status: status || 'maybe', respondedAt: new Date() });
  }
  await event.save();
  res.json(event);
});

module.exports = router;
