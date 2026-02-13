const express = require("express");
const authController = require("../controllers/customerAuthController");
const {
  adminGetCustomer,
  adminUpdateCustomer,
  adminDeleteCustomer,
} = require("../controllers/customerController");

const { quickSignup, registerCustomer, loginCustomer, logoutCustomer, getMe, updateMe } = authController;
const { listMyQuotes } = require("../controllers/quoteController");
const { customerProtect } = require("../middleware/customerAuthMiddleware");
const { protectUser } = require("../middleware/userAuth");
const { requireRole } = require("../middleware/authz");

const router = express.Router();

// Public
router.post("/quick-signup", quickSignup);
router.post("/register", registerCustomer);
router.post("/login", loginCustomer);
router.post("/logout", logoutCustomer);

// Customer self service
router.get("/me", customerProtect, getMe);
router.put("/me", customerProtect, updateMe);
router.get("/me/quotes", customerProtect, listMyQuotes);

// Admin
router.use(protectUser, requireRole("admin"));
router.get("/:id", adminGetCustomer);
router.put("/:id", adminUpdateCustomer);
router.delete("/:id", adminDeleteCustomer);

module.exports = router;
