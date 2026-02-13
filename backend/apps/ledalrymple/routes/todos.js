const express = require('express');
const { getTodoModel } = require('../models/Todo');
const { requireAuth, requireLiveIn } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth, requireLiveIn);

router.get('/', async (req, res) => {
  const Todo = getTodoModel();
  const todos = await Todo.find({ householdId: req.ledalUser.householdId }).sort({ createdAt: -1 });
  res.json(todos);
});

router.post('/', async (req, res) => {
  const { title, description, dueDate } = req.body || {};
  if (!title) return res.status(400).json({ message: 'Title required' });
  const Todo = getTodoModel();
  const todo = await Todo.create({
    householdId: req.ledalUser.householdId,
    title,
    description,
    dueDate,
    createdBy: req.ledalUser._id,
  });
  res.status(201).json(todo);
});

router.put('/:id', async (req, res) => {
  const Todo = getTodoModel();
  const todo = await Todo.findOneAndUpdate(
    { _id: req.params.id, householdId: req.ledalUser.householdId },
    { ...req.body, updatedBy: req.ledalUser._id },
    { new: true }
  );
  if (!todo) return res.status(404).json({ message: 'Not found' });
  res.json(todo);
});

router.post('/:id/toggle', async (req, res) => {
  const Todo = getTodoModel();
  const todo = await Todo.findOne({ _id: req.params.id, householdId: req.ledalUser.householdId });
  if (!todo) return res.status(404).json({ message: 'Not found' });
  todo.completed = !todo.completed;
  todo.completedAt = todo.completed ? new Date() : null;
  todo.updatedBy = req.ledalUser._id;
  await todo.save();
  res.json(todo);
});

router.delete('/:id', async (req, res) => {
  const Todo = getTodoModel();
  const todo = await Todo.findOneAndDelete({ _id: req.params.id, householdId: req.ledalUser.householdId });
  if (!todo) return res.status(404).json({ message: 'Not found' });
  res.json({ ok: true });
});

module.exports = router;
