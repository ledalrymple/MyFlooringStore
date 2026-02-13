const mongoose = require('mongoose');
const User = require('../models/User');

const ALLOWED_ROLES = new Set(['owner', 'admin', 'sales', 'warehouse', 'staff']);

function isValidObjectId(value) {
  return value && mongoose.Types.ObjectId.isValid(String(value));
}

async function listStaff(req, res) {
  try {
    const users = await User.find({}).select('_id name email roles createdAt lastLogin').lean();
    res.json(users);
  } catch (err) {
    console.error('listStaff error:', err);
    res.status(500).json({ message: 'Failed to load staff list' });
  }
}

async function updateUserRoles(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid user id' });
    }
    const rolesPayload = Array.isArray(req.body.roles) ? req.body.roles : [];
    const normalizedRoles = Array.from(
      new Set(
        rolesPayload
          .map((role) => (typeof role === 'string' ? role.trim().toLowerCase() : role))
          .filter(Boolean)
      )
    ).filter((role) => ALLOWED_ROLES.has(role));

    if (!normalizedRoles.length) {
      return res.status(400).json({ message: 'At least one valid role is required' });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const currentlyOwner = (user.roles || []).includes('owner');
    const willBeOwner = normalizedRoles.includes('owner');
    const ownerCount = await User.countDocuments({ roles: 'owner' });
    if (currentlyOwner && !willBeOwner && ownerCount <= 1) {
      return res.status(400).json({ message: 'Cannot remove owner role; at least one owner must remain' });
    }

    if (String(req.user?._id) === String(user._id) && currentlyOwner && !willBeOwner) {
      return res.status(400).json({ message: 'You cannot remove your own owner role' });
    }

    user.roles = normalizedRoles;
    await user.save();
    const sanitized = user.toObject();
    delete sanitized.password;
    res.json(sanitized);
  } catch (err) {
    console.error('updateUserRoles error:', err);
    res.status(500).json({ message: 'Failed to update user roles' });
  }
}

module.exports = {
  listStaff,
  updateUserRoles,
};
