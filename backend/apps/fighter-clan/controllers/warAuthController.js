const WarUser = require('../models/warUserModel');
const generateWarToken = require('../utils/generateWarToken');
const { normalizeString, requireNonEmptyString } = require('../utils/validationUtils');

async function registerWarUser(req, res) {
  try {
    if (process.env.WAR_SIGNUP_DISABLED === 'true') {
      return res.status(403).json({ message: 'War sign up is disabled' });
    }

    const { name, email, password } = req.body || {};
    const normalizedName = normalizeString(name);
    const normalizedEmail = normalizeString(email);
    const normalizedPassword = normalizeString(password);
    const safeName = requireNonEmptyString(normalizedName);
    const safeEmail = requireNonEmptyString(normalizedEmail);
    const safePassword = requireNonEmptyString(normalizedPassword);

    if (!safeName || !safeEmail || !safePassword) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }

    const existing = await WarUser.findOne({ email: safeEmail.toLowerCase() });
    if (existing) {
      return res.status(400).json({ message: 'War user already exists' });
    }

    const user = await WarUser.create({
      name: safeName,
      email: safeEmail.toLowerCase(),
      password: safePassword,
    });

    generateWarToken(res, user);
    return res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      mainBaseId: user.mainBase || null,
    });
  } catch (err) {
    console.error('registerWarUser error:', err);
    return res.status(500).json({ message: 'Registration failed' });
  }
}

async function loginWarUser(req, res) {
  try {
    const { email, password } = req.body || {};
    const normalizedEmail = normalizeString(email);
    const normalizedPassword = normalizeString(password);
    const safeEmail = requireNonEmptyString(normalizedEmail);
    const safePassword = requireNonEmptyString(normalizedPassword);
    if (!safeEmail || !safePassword) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await WarUser.findOne({ email: safeEmail.toLowerCase() }).select('+password');
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });
    if (user.isActive === false) {
      return res.status(403).json({ message: 'Account is inactive' });
    }

    const isMatch = await user.matchPassword(safePassword);
    if (!isMatch) return res.status(401).json({ message: 'Invalid credentials' });

    generateWarToken(res, user);
    return res.json({
      message: 'Logged in',
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        mainBaseId: user.mainBase || null,
      },
    });
  } catch (err) {
    console.error('loginWarUser error:', err);
    return res.status(500).json({ message: 'Login failed' });
  }
}

async function logoutWarUser(req, res) {
  try {
    const cookieDomain = process.env.COOKIE_DOMAIN || undefined;
    res.cookie('warToken', '', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      expires: new Date(0),
      path: '/',
      domain: cookieDomain,
    });
    return res.json({ message: 'Logged out' });
  } catch (err) {
    console.error('logoutWarUser error:', err);
    return res.status(500).json({ message: 'Logout failed' });
  }
}

async function getWarMe(req, res) {
  try {
    return res.json({
      user: {
        _id: req.warUser._id,
        name: req.warUser.name,
        email: req.warUser.email,
        role: req.warUser.role,
        mainBaseId: req.warUser.mainBase || null,
      },
    });
  } catch (err) {
    console.error('getWarMe error:', err);
    return res.status(500).json({ message: 'Fetch failed' });
  }
}

module.exports = { registerWarUser, loginWarUser, logoutWarUser, getWarMe };
