const PageNote = require('../models/pageNoteModel');
const {
  isValidObjectId,
  requireNonEmptyString,
} = require('../utils/validationUtils');

const MAX_SEARCH_LENGTH = 200;

const escapeRegExp = (value = '') => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const sanitizeTags = (tags) => {
  if (Array.isArray(tags)) {
    return tags
      .map((tag) => (typeof tag === 'string' ? tag.trim() : ''))
      .filter(Boolean);
  }
  if (!tags) return [];
  if (typeof tags === 'string') {
    return tags
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);
  }
  return [];
};

const normalizeRoles = (req) => {
  const roles = Array.isArray(req.user?.roles) ? req.user.roles : [];
  return roles.map((role) => String(role || '').toLowerCase());
};

const hasElevatedAccess = (req) => {
  const roles = normalizeRoles(req);
  return roles.includes('owner') || roles.includes('admin');
};

const parseLimit = (value) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return 50;
  return Math.min(Math.round(parsed), 200);
};

const parsePage = (value) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return 1;
  return Math.floor(parsed);
};

const listPageNotes = async (req, res, next) => {
  try {
    const moduleKey = requireNonEmptyString(req.query.moduleKey);
    if (!moduleKey) {
      return res.status(400).json({ message: 'moduleKey is required' });
    }

    const filter = { moduleKey };
    if (req.query.pageId) {
      const pageId = String(req.query.pageId || '').trim();
      if (pageId) filter.pageId = pageId;
    }
    if (req.query.status) {
      filter.status = req.query.status;
    }

    const limit = parseLimit(req.query.limit);
    const page = parsePage(req.query.page);
    const skip = (page - 1) * limit;
    const safeQuery =
      typeof req.query.q === 'string'
        ? req.query.q.trim().slice(0, MAX_SEARCH_LENGTH)
        : '';

    const executeSearch = (queryFilter) =>
      PageNote.find(queryFilter)
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('createdBy', 'name email')
        .lean();

    let notes;
    if (safeQuery) {
      try {
        notes = await executeSearch({ ...filter, $text: { $search: safeQuery } });
      } catch (err) {
        const fallbackFilter = {
          ...filter,
          text: { $regex: new RegExp(escapeRegExp(safeQuery), 'i') },
        };
        notes = await executeSearch(fallbackFilter);
      }
    } else {
      notes = await executeSearch(filter);
    }

    return res.json(notes);
  } catch (err) {
    next(err);
  }
};

const getPageNotesSummary = async (req, res, next) => {
  try {
    const moduleKey = requireNonEmptyString(req.query.moduleKey);
    if (!moduleKey) {
      return res.status(400).json({ message: 'moduleKey is required' });
    }

    const summary = await PageNote.aggregate([
      { $match: { moduleKey, status: 'open' } },
      { $group: { _id: '$pageId', openCount: { $sum: 1 } } },
      { $project: { _id: 0, pageId: '$_id', openCount: 1 } },
      { $sort: { openCount: -1, pageId: 1 } },
    ]);

    res.json(summary);
  } catch (err) {
    next(err);
  }
};

const createPageNote = async (req, res, next) => {
  try {
    const moduleKey = requireNonEmptyString(req.body.moduleKey);
    const pageId = requireNonEmptyString(req.body.pageId);
    const text = requireNonEmptyString(req.body.text);

    if (!moduleKey || !pageId || !text) {
      return res
        .status(400)
        .json({ message: 'moduleKey, pageId, and text are required' });
    }

    const note = await PageNote.create({
      moduleKey,
      pageId,
      text,
      priority: req.body.priority,
      tags: sanitizeTags(req.body.tags),
      createdBy: req.user._id,
    });

    res.status(201).json(note);
  } catch (err) {
    next(err);
  }
};

const updatePageNote = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid page note id' });
    }

    const note = await PageNote.findById(id);
    if (!note) {
      return res.status(404).json({ message: 'Page note not found' });
    }

    if (!hasElevatedAccess(req) && note.createdBy.toString() !== req.user._id.toString()) {
      return res
        .status(403)
        .json({ message: 'Not authorized to update this page note' });
    }

    if (Object.prototype.hasOwnProperty.call(req.body, 'text')) {
      const text = requireNonEmptyString(req.body.text);
      if (!text) {
        return res.status(400).json({ message: 'Text cannot be empty' });
      }
      note.text = text;
    }
    if (Object.prototype.hasOwnProperty.call(req.body, 'status')) {
      note.status = req.body.status;
    }
    if (Object.prototype.hasOwnProperty.call(req.body, 'priority')) {
      note.priority = req.body.priority;
    }
    if (Object.prototype.hasOwnProperty.call(req.body, 'tags')) {
      note.tags = sanitizeTags(req.body.tags);
    }

    await note.save();
    res.json(note);
  } catch (err) {
    next(err);
  }
};

const deletePageNote = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid page note id' });
    }

    const note = await PageNote.findById(id);
    if (!note) {
      return res.status(404).json({ message: 'Page note not found' });
    }

    if (!hasElevatedAccess(req) && note.createdBy.toString() !== req.user._id.toString()) {
      return res
        .status(403)
        .json({ message: 'Not authorized to delete this page note' });
    }

    await note.deleteOne();
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listPageNotes,
  getPageNotesSummary,
  createPageNote,
  updatePageNote,
  deletePageNote,
};
