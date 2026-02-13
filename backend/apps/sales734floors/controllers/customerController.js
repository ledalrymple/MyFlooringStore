// customerController.js - NON-AUTH business logic only
// All auth-related endpoints are in backend/controllers/customerAuthController.js

const Customer = require("../models/customerModel");
const { isValidObjectId, normalizeString } = require("../utils/validationUtils");

async function adminGetCustomer(req, res) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid customer id" });
    }
    const customer = await Customer.findById(req.params.id).select("-password");
    if (!customer) return res.status(404).json({ message: "Customer not found" });
    res.json({ customer });
  } catch (err) {
    res.status(500).json({ message: "Fetch failed" });
  }
}

async function adminUpdateCustomer(req, res) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid customer id" });
    }

    const allowedFields = [
      "name",
      "email",
      "phone",
      "address",
      "zip",
      "city",
      "state",
      "notes",
      "image",
      "purposes",
    ];

    const body = req.body || {};
    const update = {};

    for (const key of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(body, key) && body[key] !== undefined) {
        update[key] = body[key];
      }
    }

    if (update.email) update.email = normalizeString(update.email).toLowerCase();
    if (update.phone) update.phone = normalizeString(update.phone);
    if (update.zip) update.zip = normalizeString(update.zip);
    if (update.city) update.city = normalizeString(update.city);
    if (update.state) update.state = normalizeString(update.state);
    if (update.address) update.address = normalizeString(update.address);

    const customer = await Customer.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true,
      select: "-password",
    });
    if (!customer) return res.status(404).json({ message: "Customer not found" });

    res.json({ message: "Customer updated", customer });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Update failed" });
  }
}

async function adminDeleteCustomer(req, res) {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid customer id" });
    }
    const deleted = await Customer.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: "Customer not found" });
    res.json({ message: "Customer deleted" });
  } catch (err) {
    res.status(500).json({ message: "Delete failed" });
  }
}

module.exports = { adminGetCustomer, adminUpdateCustomer, adminDeleteCustomer };
