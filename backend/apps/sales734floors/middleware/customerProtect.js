const jwt = require("jsonwebtoken");
const Customer = require("../models/customerModel");
const { isValidObjectId } = require("../utils/validationUtils");

/**
 * Customer authentication middleware.
 * Accepts the main "customerToken" cookie (and a couple of legacy fallbacks),
 * verifies the JWT, ensures it represents a customer, and attaches req.customer.
 */
const customerProtect = async (req, res, next) => {
  try {
    const bearer = req.headers.authorization;
    const headerToken = bearer && bearer.startsWith("Bearer ") ? bearer.slice(7) : null;

    const token =
      req.cookies?.customerToken ||
      req.cookies?.jwt_customer || // legacy name
      headerToken ||
      req.headers["x-token"];

    if (!token) {
      return res.status(401).json({ message: "Not authorized, no customer token" });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // For defence-in-depth, enforce that this token is for a customer when the claim exists.
    const userType = decoded.userType || decoded.role;
    if (userType && userType !== "customer") {
      return res.status(401).json({ message: "Not authorized for customer context" });
    }

    if (!decoded?.id || !isValidObjectId(decoded.id)) {
      return res.status(401).json({ message: "Not authorized" });
    }

    const customer = await Customer.findById(decoded.id).select("-password");
    if (!customer) {
      return res.status(401).json({ message: "Customer not found" });
    }

    req.customer = customer;
    next();
  } catch (err) {
    if (process.env.NODE_ENV !== "production") {
      console.error("customerProtect error:", err);
    }
    return res.status(401).json({ message: "Not authorized" });
  }
};

module.exports = customerProtect;
