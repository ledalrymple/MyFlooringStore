const mongoose = require("mongoose");
const Note = require("../models/noteModel");
const { requireNonEmptyString, normalizeString } = require("../utils/validationUtils");

const VALID_TARGET_TYPES = ["customer", "order", "quote", "inventory", "todo"];

const getNotesForTarget = async (req, res, next) => {
  try {
    const { targetType, targetId } = req.query;
    if (!targetType || !targetId) {
      return res
        .status(400)
        .json({ message: "targetType and targetId are required" });
    }
    if (!VALID_TARGET_TYPES.includes(targetType)) {
      return res.status(400).json({ message: "Invalid targetType" });
    }
    const notes = await Note.find({ targetType, targetId })
      .sort({ createdAt: -1 })
      .populate("user", "name email")
      .lean();
    res.json(notes);
  } catch (err) {
    next(err);
  }
};

const createNote = async (req, res, next) => {
  try {
    const { targetType, targetId, text } = req.body;
    const trimmedText = requireNonEmptyString(text);
    if (!targetType || !targetId || !trimmedText) {
      return res
        .status(400)
        .json({ message: "targetType, targetId, and text are required" });
    }
    if (!VALID_TARGET_TYPES.includes(targetType)) {
      return res.status(400).json({ message: "Invalid targetType" });
    }
    if (!String(targetId).trim()) {
      return res.status(400).json({ message: "targetId is required" });
    }

    const note = await Note.create({
      targetType,
      targetId: targetId.toString().trim(),
      text: normalizeString(text),
      user: req.user._id,
    });
    await note.populate("user", "name email");
    res.status(201).json(note);
  } catch (err) {
    next(err);
  }
};

const deleteNote = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid note id" });
    }

    const note = await Note.findById(id);
    if (!note) {
      return res.status(404).json({ message: "Note not found" });
    }

    const roles = Array.isArray(req.user?.roles) ? req.user.roles : [];
    const normalizedRoles = roles.map((r) => r.toLowerCase());
    const hasElevated = normalizedRoles.includes("owner") || normalizedRoles.includes("admin");

    if (!hasElevated && note.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized to delete this note" });
    }

    await note.remove();
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getNotesForTarget,
  createNote,
  deleteNote,
};
