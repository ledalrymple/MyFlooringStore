const mongoose = require('mongoose');
const { getLedalrympleConnection } = require('../utils/db');

const todoSchema = new mongoose.Schema(
  {
    householdId: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalHousehold', required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date },
    dueDate: { type: Date },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalUser' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalUser' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'LedalUser' },
    reminders: [{ type: String }],
  },
  { timestamps: true }
);

let TodoModel;
function getTodoModel() {
  if (!TodoModel) {
    TodoModel = getLedalrympleConnection().model('LedalTodo', todoSchema);
  }
  return TodoModel;
}

module.exports = { getTodoModel };
