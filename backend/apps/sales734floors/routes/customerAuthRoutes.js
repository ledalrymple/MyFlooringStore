const express = require("express");
const {
  quickSignup,
  registerCustomer,
  loginCustomer,
  logoutCustomer,
  getMe,
  updateMe,
} = require("../controllers/customerAuthController");

const customerProtect = require("../middleware/customerProtect"); // Import the customerProtect middleware

const router = express.Router();

router.post("/quick-signup", quickSignup);
router.post("/register", registerCustomer);
router.post("/login", loginCustomer);
router.get("/me", customerProtect, getMe); // Apply middleware here
router.put("/me", customerProtect, updateMe); // Apply middleware here
router.post("/logout", logoutCustomer);

module.exports = router;
