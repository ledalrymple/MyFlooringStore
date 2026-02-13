const mongoose = require('mongoose');
const Schedule = require('../models/Schedule');

const parseValidDate = (value) => {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const buildQuery = (query, req) => {
  const filter = {};
  const { status, from, to, customerId, userId } = query;
  if (status) filter.status = status;
  if (from || to) {
    filter.start = {};
    const fromDate = parseValidDate(from);
    if (fromDate) filter.start.$gte = fromDate;
    const toDate = parseValidDate(to);
    if (toDate) filter.start.$lte = toDate;
  }
  if (customerId && mongoose.isValidObjectId(customerId)) filter.customerId = customerId;
  if (userId && mongoose.isValidObjectId(userId)) filter.userId = userId;
  return filter;
};

exports.listSchedules = async (req, res, next) => {
  try {
    const filter = buildQuery(req.query, req);
    const list = await Schedule.find(filter).sort({ start: 1 }).lean();
    res.json(list);
  } catch (e) {
    next(e);
  }
};

exports.listCustomerSchedules = async (req, res, next) => {
  try {
    const customerId = req.customer?._id || req.customer?.id;
    if (!customerId) return res.status(401).json({ error: 'Not authorized' });
    const filter = buildQuery(req.query, req);
    filter.customerId = customerId;
    const list = await Schedule.find(filter).sort({ start: 1 }).lean();
    res.json(list);
  } catch (e) {
    next(e);
  }
};

exports.getSchedule = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ error: 'Invalid id' });
    const item = await Schedule.findById(id).lean();
    if (!item) return res.status(404).json({ error: 'Not found' });
    res.json(item);
  } catch (e) {
    next(e);
  }
};

exports.createSchedule = async (req, res, next) => {
  try {
    const { title, description, start, end, status, customerId, userId, location, notes, notifyEmail, notifySms } = req.body || {};
    if (!title || !start || !end) return res.status(400).json({ error: 'title, start, and end are required' });
    const startDate = parseValidDate(start);
    if (!startDate) return res.status(400).json({ error: 'Invalid start date' });
    const endDate = parseValidDate(end);
    if (!endDate) return res.status(400).json({ error: 'Invalid end date' });
    if (endDate < startDate) return res.status(400).json({ error: 'end must be after start' });
    const payload = {
      title,
      description,
      start: startDate,
      end: endDate,
      status: status || 'scheduled',
      customerId: customerId && mongoose.isValidObjectId(customerId) ? customerId : undefined,
      userId: userId && mongoose.isValidObjectId(userId) ? userId : undefined,
      location,
      notes,
      notifyEmail: !!notifyEmail,
      notifySms: !!notifySms,
      createdBy: req.user?._id,
      updatedBy: req.user?._id,
    };
    const created = await Schedule.create(payload);
    // TODO: notification hook
    res.status(201).json(created);
  } catch (e) {
    next(e);
  }
};

exports.updateSchedule = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ error: "Invalid id" });

    const body = req.body || {};
    const allowedFields = [
      "title",
      "start",
      "end",
      "notes",
      "status",
      "customerId",
      "userId",
      "location",
      "notifyEmail",
      "notifySms",
      "color",
    ];

    const update = {};
    for (const key of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(body, key) && body[key] !== undefined) {
        update[key] = body[key];
      }
    }

    if (Object.prototype.hasOwnProperty.call(update, "start")) {
      const parsedStart = parseValidDate(update.start);
      if (!parsedStart) {
        return res.status(400).json({ error: "Invalid start date" });
      }
      update.start = parsedStart;
    }
    if (Object.prototype.hasOwnProperty.call(update, "end")) {
      const parsedEnd = parseValidDate(update.end);
      if (!parsedEnd) {
        return res.status(400).json({ error: "Invalid end date" });
      }
      update.end = parsedEnd;
    }
    if (update.end && update.start && update.end < update.start) {
      return res.status(400).json({ error: "end must be after start" });
    }
    if (update.customerId && !mongoose.isValidObjectId(update.customerId)) delete update.customerId;
    if (update.userId && !mongoose.isValidObjectId(update.userId)) delete update.userId;

    update.updatedBy = req.user?._id;

    const updated = await Schedule.findByIdAndUpdate(id, update, { new: true });
    if (!updated) return res.status(404).json({ error: "Not found" });
    // TODO: notification hook
    res.json(updated);
  } catch (err) {
    console.error(err);
    next(err);
  }
};

exports.deleteSchedule = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ error: 'Invalid id' });
    const deleted = await Schedule.findByIdAndDelete(id);
    if (!deleted) return res.status(404).json({ error: 'Not found' });
    res.json({ message: 'Deleted' });
  } catch (e) {
    next(e);
  }
};
