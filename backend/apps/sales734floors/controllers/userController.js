const User = require('../models/User');
const generateUserToken = require('../utils/generateUserToken');

// userController.js - NON-AUTH business logic only.
// This file provides the handlers expected by routes/userRoutes.js

// POST /api/users/register
async function registerUser(req, res) {
  try {
    if (
      process.env.NODE_ENV === 'production' &&
      process.env.ALLOW_USER_SELF_REGISTER !== 'true'
    ) {
      return res.status(403).json({ message: 'User self-registration is disabled' });
    }

    const { email, password, name = '', roles = [] } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) return res.status(409).json({ message: 'Email already in use' });

    const user = await User.create({
      email: email.toLowerCase().trim(),
      password,
      name,
      roles: roles.length ? roles : ['owner'], // default to owner if not provided
    });

    // generate token cookie
    generateUserToken(res, user);

    res.status(201).json({
      message: 'User registered',
      user: {
        _id: user._id,
        email: user.email,
        name: user.name,
        roles: user.roles,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Registration failed' });
  }
}

// POST /api/users/login
async function loginUser(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });

    const isMatch = await user.matchPassword(password);
    if (!isMatch) return res.status(401).json({ message: 'Invalid credentials' });

    generateUserToken(res, user);

    res.json({
      message: 'Logged in',
      user: {
        _id: user._id,
        email: user.email,
        name: user.name,
        roles: user.roles,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Login failed' });
  }
}

// GET /api/users/me
async function getMe(req, res) {
  try {
    return res.json({ user: req.user });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Fetch failed' });
  }
}

// PUT /api/users/me
async function updateMe(req, res) {
  try {
    const u = await User.findById(req.user._id).select('+password');
    if (!u) return res.status(404).json({ message: 'User not found' });

    const {
      name,
      email,
      username,
      status,
      phone,
      bio,
      company,
      title,
      address,
      avatarUrl,
      currentPassword,
      newPassword,
      confirmPassword,
    } = req.body || {};
    if (name !== undefined) u.name = name;
    if (email !== undefined) u.email = email.toLowerCase().trim();
    if (username !== undefined) {
      u.username = typeof username === 'string' ? username.toLowerCase().trim() : username;
    }
    if (status !== undefined) {
      const roles = Array.isArray(req.user?.roles) ? req.user.roles : [];
      const normalizedRoles = roles.map((role) => String(role || '').toLowerCase());
      const isElevated = normalizedRoles.includes('owner') || normalizedRoles.includes('admin');
      if (!isElevated) {
        return res.status(403).json({ message: 'Admin access required' });
      }
      const nextStatus = String(status || '').toLowerCase();
      if (!['active', 'suspended'].includes(nextStatus)) {
        return res.status(400).json({ message: 'Invalid status value' });
      }
      u.status = nextStatus;
    }
    if (phone !== undefined) u.phone = phone;
    if (bio !== undefined) u.bio = bio;
    if (company !== undefined) u.company = company;
    if (title !== undefined) u.title = title;
    if (address !== undefined) u.address = address;
    if (avatarUrl !== undefined) u.avatarUrl = avatarUrl;

    if (currentPassword || newPassword || confirmPassword) {
      if (!currentPassword || !newPassword || !confirmPassword) {
        return res.status(400).json({ message: 'Current and new passwords are required' });
      }
      if (newPassword !== confirmPassword) {
        return res.status(400).json({ message: 'New passwords do not match' });
      }
      const isMatch = await u.matchPassword(currentPassword);
      if (!isMatch) {
        return res.status(400).json({ message: 'Current password is incorrect' });
      }
      u.password = newPassword;
    }

    await u.save();

    return res.json({ message: 'Profile updated', user: u });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Update failed' });
  }
}

// POST /api/users/logout
async function logoutUser(req, res) {
  try {
    // clear cookie
    res.clearCookie('token', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
    });
    return res.json({ message: 'Logged out' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Logout failed' });
  }
}

module.exports = { registerUser, loginUser, getMe, updateMe, logoutUser };
