const Todo = require("../models/todoModel");
const { isValidObjectId } = require("../utils/validationUtils");

const MAX_SEARCH_LENGTH = 100;

const escapeRegExp = (value = "") =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const sanitizeTags = (tags) => {
  if (Array.isArray(tags)) return tags;
  if (!tags) return [];
  if (typeof tags === "string") {
    return tags
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
  }
  return [];
};

const getTodos = async (req, res, next) => {
  try {
    const { status, priority, search, tag } = req.query;
    const filter = { user: req.user._id };

    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    if (tag) filter.tags = tag;
    if (search) {
      const safeSearch =
        typeof search === "string"
          ? search.slice(0, MAX_SEARCH_LENGTH)
          : "";
      const escaped = escapeRegExp(safeSearch.trim());
      if (escaped) {
        const regex = new RegExp(escaped, "i");
        filter.$or = [{ title: regex }, { description: regex }];
      }
    }

    const todos = await Todo.find(filter)
      .sort({
        isPinned: -1,
        orderIndex: 1,
        dueDate: 1,
        createdAt: -1,
      })
      .lean();

    res.json(todos);
  } catch (err) {
    next(err);
  }
};

const createTodo = async (req, res, next) => {
  try {
    const {
      title,
      description,
      status,
      priority,
      dueDate,
      tags,
      isPinned,
    } = req.body;

    if (!title) {
      return res.status(400).json({ message: "Title is required" });
    }

    const todo = await Todo.create({
      user: req.user._id,
      title,
      description: description || "",
      status,
      priority,
      dueDate,
      tags: sanitizeTags(tags),
      isPinned: Boolean(isPinned),
    });

    res.status(201).json(todo);
  } catch (err) {
    next(err);
  }
};

const updateTodo = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid todo ID" });
    }
    const todo = await Todo.findById(id);
    if (!todo) {
      return res.status(404).json({ message: "Todo not found" });
    }
    if (todo.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized for this todo" });
    }

    const allowedFields = {
      title: req.body.title,
      description: req.body.description,
      status: req.body.status,
      priority: req.body.priority,
      dueDate: req.body.dueDate,
      tags: sanitizeTags(req.body.tags),
      isPinned: req.body.isPinned,
      archived: req.body.archived,
      orderIndex: req.body.orderIndex,
    };

    const prevStatus = todo.status;

    Object.entries(allowedFields).forEach(([key, value]) => {
      if (value !== undefined) {
        todo[key] = value;
      }
    });

    if (allowedFields.status) {
      if (allowedFields.status === "done") {
        todo.completedAt = todo.completedAt || new Date();
      } else if (prevStatus === "done") {
        todo.completedAt = undefined;
      }
    }

    await todo.save();
    res.json(todo);
  } catch (err) {
    next(err);
  }
};

const toggleTodoDone = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid todo ID" });
    }
    const todo = await Todo.findById(id);
    if (!todo) {
      return res.status(404).json({ message: "Todo not found" });
    }
    if (todo.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized for this todo" });
    }

    const isDone = todo.status === "done";
    todo.status = isDone ? "todo" : "done";
    todo.completedAt = isDone ? undefined : new Date();

    await todo.save();
    res.json(todo);
  } catch (err) {
    next(err);
  }
};

const deleteTodo = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid todo ID" });
    }
    const todo = await Todo.findById(id);
    if (!todo) {
      return res.status(404).json({ message: "Todo not found" });
    }
    if (todo.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized for this todo" });
    }
    await todo.deleteOne();
    res.json({ success: true, message: "Todo deleted" });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getTodos,
  createTodo,
  updateTodo,
  toggleTodoDone,
  deleteTodo,
};
