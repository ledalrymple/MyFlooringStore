const customerService = require("../services/customerService");
const generateCustomerToken = require("../utils/generateCustomerToken");
const { normalizeString, requireNonEmptyString } = require("../utils/validationUtils");

async function quickSignup(req, res) {
  try {
    const {
      name,
      phone,
      purposes = [],
      notes = "",
      address = "",
      zip = "",
      city = "",
      state = "",
    } = req.body || {};
    const safeName = requireNonEmptyString(normalizeString(name));
    const safePhone = requireNonEmptyString(normalizeString(phone));
    if (!safeName || !safePhone)
      return res.status(400).json({ success: false, message: "Name and phone are required" });

    const normalizedPurposes = Array.isArray(purposes) ? purposes : [];
    const normalizedNotes = normalizeString(notes);
    const normalizedAddress = normalizeString(address);
    const normalizedZip = normalizeString(zip);
    const normalizedCity = normalizeString(city);
    const normalizedState = normalizeString(state);

    const { customer, newCustomer } = await customerService.quickSignup({
      name: safeName,
      phone: safePhone,
      purposes: normalizedPurposes,
      notes: normalizedNotes,
      address: normalizedAddress,
      zip: normalizedZip,
      city: normalizedCity,
      state: normalizedState,
    });
    generateCustomerToken(res, customer._id);

    return res
      .status(newCustomer ? 201 : 200)
      .json({
        success: true,
        message: newCustomer ? "Quick signup successful" : "Existing customer refreshed",
        customer,
      });
  } catch (err) {
    console.error("quickSignup error:", err);
    return res.status(500).json({ success: false, message: err.message || "Quick signup failed" });
  }
}

async function registerCustomer(req, res) {
  try {
    const { name, email, phone, address, zip, city, state, password, image } = req.body || {};
    const safeName = requireNonEmptyString(normalizeString(name));
    const safePassword = requireNonEmptyString(normalizeString(password));
    if (!safeName || !safePassword)
      return res.status(400).json({ success: false, message: "Name and password are required" });

    const normalizedEmail = normalizeString(email).toLowerCase();
    const normalizedPhone = normalizeString(phone);
    const normalizedAddress = normalizeString(address);
    const normalizedZip = normalizeString(zip);
    const normalizedCity = normalizeString(city);
    const normalizedState = normalizeString(state);
    const normalizedImage = normalizeString(image);

    const customer = await customerService.registerCustomer({
      name: safeName,
      email: normalizedEmail,
      phone: normalizedPhone,
      address: normalizedAddress,
      zip: normalizedZip,
      city: normalizedCity,
      state: normalizedState,
      password: safePassword,
      image: normalizedImage,
    });
    generateCustomerToken(res, customer._id);
    return res.status(201).json({ success: true, message: "Customer registered", customer });
  } catch (err) {
    console.error("registerCustomer error:", err);
    return res.status(500).json({ success: false, message: err.message || "Registration failed" });
  }
}

async function loginCustomer(req, res) {
  try {
    const { email, phone, password } = req.body || {};
    const normalizedEmail = normalizeString(email).toLowerCase();
    const normalizedPhone = normalizeString(phone);
    const safePassword = requireNonEmptyString(normalizeString(password));
    if (!normalizedEmail && !normalizedPhone)
      return res.status(400).json({ success: false, message: "Email or phone is required" });
    if (!safePassword) return res.status(400).json({ success: false, message: "Password is required" });

    const customer = await customerService.loginCustomer({
      email: normalizedEmail || undefined,
      phone: normalizedPhone || undefined,
      password: safePassword,
    });
    generateCustomerToken(res, customer._id);
    return res.json({ success: true, message: "Logged in", customer });
  } catch (err) {
    console.error("loginCustomer error:", err);
    return res.status(401).json({ success: false, message: err.message || "Invalid credentials" });
  }
}

async function logoutCustomer(req, res) {
  try {
    res.clearCookie("customerToken", { path: "/" });
    return res.json({ success: true, message: "Logged out" });
  } catch (err) {
    console.error("logoutCustomer error:", err);
    return res.status(500).json({ success: false, message: "Logout failed" });
  }
}

async function getMe(req, res) {
  try {
    const customerId = req.customer && req.customer._id ? req.customer._id : null;
    if (!customerId) return res.status(401).json({ success: false, message: "Not authorized" });

    const result = await customerService.getCustomerProfile(customerId);
    return res.json({ success: true, customer: result.customer, quotes: result.quoteCounts });
  } catch (err) {
    console.error("getMe error:", err);
    return res.status(500).json({ success: false, message: "Fetch failed" });
  }
}

async function updateMe(req, res) {
  try {
    const customerId = req.customer && req.customer._id ? req.customer._id : null;
    if (!customerId) return res.status(401).json({ success: false, message: "Not authorized" });

    const updated = await customerService.updateCustomerProfile(customerId, req.body || {});
    return res.json({ success: true, message: "Profile updated", customer: updated });
  } catch (err) {
    console.error("updateMe error:", err);
    return res.status(500).json({ success: false, message: err.message || "Update failed" });
  }
}

module.exports = { quickSignup, registerCustomer, loginCustomer, logoutCustomer, getMe, updateMe };
