const mongoose = require("mongoose");

const noteSchema = new mongoose.Schema(
  {
    targetType: {
      type: String,
      required: true,
      enum: ["customer", "order", "quote", "inventory", "todo"],
    },
    targetId: {
      type: String,
      required: true,
      trim: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    text: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Note", noteSchema);
