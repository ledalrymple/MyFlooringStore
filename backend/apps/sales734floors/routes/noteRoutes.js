const express = require("express");
const {
  getNotesForTarget,
  createNote,
  deleteNote,
} = require("../controllers/noteController");

const router = express.Router();
const userProtect = require("../middleware/userProtect");

router.use(userProtect);

router.route("/").get(getNotesForTarget).post(createNote);
router.route("/:id").delete(deleteNote);

module.exports = router;
