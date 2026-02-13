const express = require("express");
const router = express.Router();
const {
  getTodos,
  createTodo,
  updateTodo,
  toggleTodoDone,
  deleteTodo,
} = require("../controllers/todoController");
const userProtect = require("../middleware/userProtect");

router.use(userProtect);

router.get("/", getTodos);
router.post("/", createTodo);
router.put("/:id", updateTodo);
router.patch("/:id/toggle", toggleTodoDone);
router.delete("/:id", deleteTodo);

module.exports = router;
