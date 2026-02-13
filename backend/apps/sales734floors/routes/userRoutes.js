const express = require("express");
const router = express.Router();
const {
  registerUser,
  loginUser,
  getMe,
  updateMe,
  logoutUser,
} = require("../controllers/userController");
const { protectUser } = require("../middleware/userAuth");

router.post("/register", registerUser);
router.post("/login", loginUser);
router.get("/me", protectUser, getMe);
router.put("/me", protectUser, updateMe);
router.post("/logout", logoutUser);

module.exports = router;
