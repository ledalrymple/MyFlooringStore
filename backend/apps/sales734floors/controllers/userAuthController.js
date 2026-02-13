const User = require('../models/User');
const userService = require('../services/userService');
const generateUserToken = require('../utils/generateUserToken');
const { normalizeString, requireNonEmptyString } = require('../utils/validationUtils');

// userAuthController.js - thin handlers delegating to services

async function registerUser(req, res) {
  try {
    if (
      process.env.NODE_ENV === 'production' &&
      process.env.ALLOW_USER_SELF_REGISTER !== 'true'
    ) {
      return res
        .status(403)
        .json({ success: false, message: 'User self-registration is disabled' });
    }

    const { email, password, name = '', roles = [] } = req.body || {};
    const normalizedEmail = normalizeString(email);
    const normalizedPassword = normalizeString(password);
    const safeEmail = requireNonEmptyString(normalizedEmail);
    const safePassword = requireNonEmptyString(normalizedPassword);
    if (!safeEmail || !safePassword) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const normalizedName = normalizeString(name);
    const safeRoles = Array.isArray(roles) ? roles : [];

    const user = await userService.registerUser(safeEmail.toLowerCase(), safePassword, normalizedName, safeRoles);
    generateUserToken(res, user);
    return res.status(201).json({ success: true, message: 'User registered', user });
  } catch (err) {
    console.error('registerUser error:', err);
    return res.status(500).json({ success: false, message: err.message || 'Registration failed' });
  }
}

async function loginUser(req, res) {
  try {
    const { email, password } = req.body || {};
    const normalizedEmail = normalizeString(email);
    const normalizedPassword = normalizeString(password);
    const safeEmail = requireNonEmptyString(normalizedEmail);
    const safePassword = requireNonEmptyString(normalizedPassword);
    if (!safeEmail || !safePassword) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const user = await userService.loginUser(safeEmail.toLowerCase(), safePassword);
    generateUserToken(res, user);
    return res.json({ success: true, message: 'Logged in', user });
  } catch (err) {
    console.error('loginUser error:', err);
    return res.status(401).json({ success: false, message: err.message || 'Invalid credentials' });
  }
}

async function logoutUser(req, res) {
  try {
    res.clearCookie('token', { path: '/' });
    return res.json({ success: true, message: 'Logged out' });
  } catch (err) {
    console.error('logoutUser error:', err);
    return res.status(500).json({ success: false, message: 'Logout failed' });
  }
}

async function getMe(req, res) {
  try {
    const userId = req.user && req.user._id ? req.user._id : null;
    if (!userId) return res.status(401).json({ success: false, message: 'Not authorized' });

    const user = await userService.getUserProfile(userId);
    return res.json({ success: true, user });
  } catch (err) {
    console.error('getMe error:', err);
    return res.status(500).json({ success: false, message: 'Fetch failed' });
  }
}

async function updateMe(req, res) {
  try {
    const userId = req.user && req.user._id ? req.user._id : null;
    if (!userId) return res.status(401).json({ success: false, message: 'Not authorized' });

    const update = { ...(req.body || {}) };
    const roles = Array.isArray(req.user?.roles) ? req.user.roles : [];
    const normalizedRoles = roles.map((role) => String(role || '').toLowerCase());
    const isElevated = normalizedRoles.includes('owner') || normalizedRoles.includes('admin');

    if (update.status !== undefined) {
      if (!isElevated) {
        return res.status(403).json({ success: false, message: 'Admin access required' });
      }
      const nextStatus = String(update.status || '').toLowerCase();
      if (!['active', 'suspended'].includes(nextStatus)) {
        return res.status(400).json({ success: false, message: 'Invalid status value' });
      }
      update.status = nextStatus;
    }

    if (update.currentPassword || update.newPassword || update.confirmPassword) {
      const { currentPassword, newPassword, confirmPassword } = update;
      if (!currentPassword || !newPassword || !confirmPassword) {
        return res.status(400).json({ success: false, message: 'Current and new passwords are required' });
      }
      if (newPassword !== confirmPassword) {
        return res.status(400).json({ success: false, message: 'New passwords do not match' });
      }
      const user = await User.findById(userId).select('+password');
      if (!user) return res.status(404).json({ success: false, message: 'User not found' });
      const isMatch = await user.matchPassword(currentPassword);
      if (!isMatch) {
        return res.status(400).json({ success: false, message: 'Current password is incorrect' });
      }
      update.password = newPassword;
    }

    delete update.currentPassword;
    delete update.newPassword;
    delete update.confirmPassword;

    const updated = await userService.updateUserProfile(userId, update);
    return res.json({ success: true, message: 'Profile updated', user: updated });
  } catch (err) {
    console.error('updateMe error:', err);
    return res.status(500).json({ success: false, message: err.message || 'Update failed' });
  }
}

module.exports = { registerUser, loginUser, logoutUser, getMe, updateMe };
