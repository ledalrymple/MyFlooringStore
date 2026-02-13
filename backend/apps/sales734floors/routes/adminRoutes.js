const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Permission = require('../models/Permission');
const Role = require('../models/Role');
const User = require('../models/User');
const Customer = require('../models/customerModel');
const Quote = require('../models/Quote');
const Order = require('../models/Order');
const Setting = require('../models/Setting');
const WarUser = require('../../fighter-clan/models/warUserModel');
const { requireRole } = require('../middleware/authz');
const { protectUser } = require('../middleware/userAuth');
const {
  createQuote,
  listQuotes,
  getQuote,
  updateQuote,
  deleteQuote,
} = require('../controllers/quoteController');
const scheduleRoutes = require('./scheduleRoutes');
const {
  createOrder,
  listOrders,
  getOrder,
  updateOrder,
  deleteOrder,
  createOrderFromQuote,
  revertOrderToQuote,
} = require('../controllers/orderController');
const { getSetting, upsertSetting } = require('../controllers/settingController');
const { getAdminStats } = require('../controllers/statsController');
const {
  getAdminThemeSettings,
  updateAdminThemeSettings,
} = require('../controllers/themeSettingsController');

// All endpoints here require at least 'admin' role; 'owner' also allowed
router.use(protectUser);
router.use(requireRole('admin'));

// ---- Stats ----
router.get('/stats', getAdminStats);

// ---- Settings ----
router.get('/settings/:key', getSetting);
router.put('/settings/:key', upsertSetting);
router.get('/theme', getAdminThemeSettings);
router.put('/theme', updateAdminThemeSettings);

// ---- Schedule ----
router.use('/schedule', scheduleRoutes);

// ---- Permissions ----
router.post('/permissions', async (req, res, next) => {
  try {
    const { key, description } = req.body || {};
    if (!key) return res.status(400).json({ error: 'key is required' });
    const p = await Permission.create({ key, description });
    res.status(201).json(p);
  } catch (e) { next(e); }
});

router.get('/permissions', async (req, res, next) => {
  try {
    const list = await Permission.find().sort({ key: 1 }).lean();
    res.json(list);
  } catch (e) { next(e); }
});

// ---- Roles ----
router.post('/roles', async (req, res, next) => {
  try {
    const { name, description, permissions = [] } = req.body || {};
    if (!name) return res.status(400).json({ error: 'name is required' });
    const r = await Role.create({ name, description, permissions });
    res.status(201).json(r);
  } catch (e) {
    if (e?.code === 11000) {
      return res.status(409).json({ error: 'role already exists' });
    }
    next(e);
  }
});

// Update role (name or description)
router.patch('/roles/:name', async (req, res, next) => {
  try {
    const currentName = req.params.name;
    const { name: newName, description } = req.body || {};

    // Prevent renaming core roles but allow description edits
    const isCore = ['owner', 'admin'].includes(currentName);
    if (isCore && newName && newName !== currentName) {
      return res.status(400).json({ error: 'cannot rename core role' });
    }

    const update = {};
    if (newName) update.name = newName;
    if (description !== undefined) update.description = description;

    const role = await Role.findOneAndUpdate(
      { name: currentName },
      { $set: update },
      { new: true }
    );

    if (!role) return res.status(404).json({ error: 'role not found' });
    res.json(role);
  } catch (e) {
    if (e?.code === 11000) {
      return res.status(409).json({ error: 'role already exists' });
    }
    next(e);
  }
});

router.get('/roles', async (req, res, next) => {
  try {
    const list = await Role.find().sort({ name: 1 }).lean();
    res.json(list);
  } catch (e) { next(e); }
});

router.delete('/roles/:name', async (req, res, next) => {
  try {
    const identifier = req.params.name;
    if (['owner', 'admin'].includes(identifier)) {
      return res.status(400).json({ error: 'cannot delete core role' });
    }
    const isObjectId = /^[a-f\d]{24}$/i.test(identifier);
    const query = isObjectId
      ? { _id: new mongoose.Types.ObjectId(identifier) }
      : { name: { $regex: `^${identifier}$`, $options: 'i' } };
    console.log('DELETE /roles identifier=', identifier, 'query=', query);
    const result = await Role.findOneAndDelete(query);
    if (!result) return res.status(404).json({ error: 'role not found' });
    res.json({ message: 'role deleted' });
  } catch (e) { next(e); }
});

router.patch('/roles/:name/permissions', async (req, res, next) => {
  try {
    const { add = [], remove = [] } = req.body || {};
    const role = await Role.findOne({ name: req.params.name });
    if (!role) return res.status(404).json({ error: 'role not found' });
    const permSet = new Set(role.permissions || []);
    add.forEach(p => permSet.add(p));
    remove.forEach(p => permSet.delete(p));
    role.permissions = [...permSet];
    await role.save();
    res.json(role);
  } catch (e) { next(e); }
});

// ---- Users ----
router.post('/users', async (req, res, next) => {
  try {
    const { email, name = '', password = '', roles = [] } = req.body || {};
    if (!email) return res.status(400).json({ error: 'email is required' });
    const normalizedEmail = String(email).toLowerCase().trim();
    const normalizedRoles = Array.isArray(roles)
      ? roles
          .map((role) => String(role || '').trim().toLowerCase())
          .filter(Boolean)
      : [];
    const safeRoles = normalizedRoles.length ? Array.from(new Set(normalizedRoles)) : ['staff'];

    let user = await User.findOne({ email: normalizedEmail });
    if (user) {
      user.name = name || user.name;
      user.roles = Array.from(new Set([...(user.roles || []), ...safeRoles]));
      const safePassword = String(password || '').trim();
      if (safePassword) {
        user.password = safePassword;
      }
      await user.save();
      const payload = user.toObject();
      delete payload.password;
      return res.json(payload);
    }

    const safePassword = String(password || '').trim();
    if (!safePassword) {
      return res.status(400).json({ error: 'password is required for new users' });
    }

    user = await User.create({
      email: normalizedEmail,
      name,
      password: safePassword,
      roles: safeRoles,
    });

    const payload = user.toObject();
    delete payload.password;
    return res.status(201).json(payload);
  } catch (e) { next(e); }
});

router.patch('/users/:email/roles', async (req, res, next) => {
  try {
    const { add = [], remove = [] } = req.body || {};
    const user = await User.findOne({ email: req.params.email });
    if (!user) return res.status(404).json({ error: 'user not found' });
    const roleSet = new Set(user.roles || []);
    add.forEach(r => roleSet.add(r));
    remove.forEach(r => roleSet.delete(r));
    user.roles = [...roleSet];
    await user.save();
    res.json(user);
  } catch (e) { next(e); }
});

router.get('/users', async (req, res, next) => {
  try {
    const list = await User.find().sort({ email: 1 }).lean();
    res.json(list);
  } catch (e) { next(e); }
});

router.delete('/users/:email', async (req, res, next) => {
  try {
    const email = String(req.params.email || '').toLowerCase().trim();
    if (!email) return res.status(400).json({ error: 'email is required' });
    if (String(req.user?.email || '').toLowerCase() === email) {
      return res.status(400).json({ error: 'cannot delete your own account' });
    }

    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ error: 'user not found' });

    if ((user.roles || []).includes('owner')) {
      const ownerCount = await User.countDocuments({ roles: 'owner' });
      if (ownerCount <= 1) {
        return res.status(400).json({ error: 'cannot delete the last owner' });
      }
    }

    const result = await User.deleteOne({ email });
    if (result.deletedCount === 0) return res.status(404).json({ error: 'user not found' });
    res.json({ message: 'user deleted' });
  } catch (e) { next(e); }
});

// ---- War Commander Owner ----
router.post('/war-users/owner', async (req, res, next) => {
  try {
    const { email, password, name } = req.body || {};
    const safeEmail = typeof email === 'string' ? email.toLowerCase().trim() : '';
    const safeName = typeof name === 'string' ? name.trim() : '';
    if (!safeEmail) return res.status(400).json({ error: 'email is required' });

    const existing = await WarUser.findOne({ email: safeEmail }).select('+password');
    if (!existing) {
      if (!safeName) return res.status(400).json({ error: 'name is required' });
      if (!password) return res.status(400).json({ error: 'password is required' });
      const created = await WarUser.create({
        email: safeEmail,
        password,
        name: safeName,
        role: 'owner',
        isActive: true,
      });
      return res.status(201).json({
        _id: created._id,
        name: created.name,
        email: created.email,
        role: created.role,
      });
    }

    if (safeName) existing.name = safeName;
    if (password) existing.password = password;
    existing.role = 'owner';
    if (existing.isActive === false) existing.isActive = true;
    await existing.save();

    return res.json({
      _id: existing._id,
      name: existing.name,
      email: existing.email,
      role: existing.role,
    });
  } catch (e) {
    if (e?.code === 11000) {
      return res.status(409).json({ error: 'email already in use' });
    }
    return next(e);
  }
});

// ---- Customers ----
router.get('/customers', async (req, res, next) => {
  try {
    const list = await Customer.find().sort({ createdAt: -1 }).select('-password').lean();
    res.json(list);
  } catch (e) { next(e); }
});

router.post('/customers', async (req, res, next) => {
  try {
    const { name, email, phone, address = '', zip = '', city = '', state = '', notes = '', purposes = [], password } = req.body || {};
    if (!name) return res.status(400).json({ error: 'name is required' });
    if (!password && !phone) return res.status(400).json({ error: 'password or phone required' });

    const existingEmail = email ? await Customer.findOne({ email: email.toLowerCase().trim() }) : null;
    if (existingEmail) return res.status(409).json({ error: 'email already in use' });

    const existingPhone = phone ? await Customer.findOne({ phone: phone.trim() }) : null;
    if (existingPhone) return res.status(409).json({ error: 'phone already in use' });

    const cust = await Customer.create({
      name,
      email: email ? email.toLowerCase().trim() : undefined,
      phone: phone ? phone.trim() : undefined,
      address,
      zip,
      city,
      state,
      notes,
      purposes,
      password: password || phone.trim(),
    });

    res.status(201).json({
      _id: cust._id,
      name: cust.name,
      email: cust.email,
      phone: cust.phone,
      address: cust.address,
      zip: cust.zip,
      city: cust.city,
      state: cust.state,
      notes: cust.notes,
      purposes: cust.purposes,
      createdAt: cust.createdAt,
    });
  } catch (e) { next(e); }
});

router.patch('/customers/:id', async (req, res, next) => {
  try {
    const update = { ...req.body };
    if (update.email) update.email = update.email.toLowerCase().trim();
    if (update.phone) update.phone = update.phone.trim();
    if (update.address) update.address = update.address.trim();
    if (update.zip) update.zip = update.zip.trim();
    if (update.city) update.city = update.city.trim();
    if (update.state) update.state = update.state.trim();
    const cust = await Customer.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true }).select('-password');
    if (!cust) return res.status(404).json({ error: 'customer not found' });
    res.json(cust);
  } catch (e) { next(e); }
});

router.delete('/customers/:id', async (req, res, next) => {
  try {
    const deleted = await Customer.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'customer not found' });
    res.json({ message: 'customer deleted' });
  } catch (e) { next(e); }
});

// ---- Quotes ----
router.get('/quotes', listQuotes);
router.post('/quotes', createQuote);
router.get('/quotes/:id', getQuote);
router.put('/quotes/:id', updateQuote);
router.delete('/quotes/:id', deleteQuote);

// ---- Orders ----
router.get('/orders', listOrders);
router.post('/orders', createOrder);
router.get('/orders/:id', getOrder);
router.put('/orders/:id', updateOrder);
router.delete('/orders/:id', deleteOrder);
router.post('/orders/from-quote/:id', createOrderFromQuote);
router.post('/orders/:id/revert-to-quote', revertOrderToQuote);

module.exports = router;
