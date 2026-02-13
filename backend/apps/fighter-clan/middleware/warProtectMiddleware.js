const jwt = require('jsonwebtoken');
const WarUser = require('../models/warUserModel');

async function protectWarUser(req, res, next) {
  try {
    const token = req.cookies?.warToken;
    if (!token) {
      return res.status(401).json({ message: 'Not authorized (no war token)' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded || decoded.domain !== 'war') {
      return res.status(401).json({ message: 'Not authorized (invalid token)' });
    }

    const user = await WarUser.findById(decoded.id).select('-password');
    if (!user) return res.status(401).json({ message: 'War user not found' });
    if (user.isActive === false) {
      return res.status(403).json({ message: 'War user is inactive' });
    }

    const allowedRoles = new Set(["owner", "admin", "user"]);
    if (!allowedRoles.has(user.role)) {
      user.role = "user";
    }

    const ownerEmail = (process.env.WAR_OWNER_EMAIL || "").toLowerCase().trim();
    if (ownerEmail && user.role === "owner" && user.email?.toLowerCase() !== ownerEmail) {
      user.role = "user";
    }

    req.warUser = user;
    return next();
  } catch (err) {
    console.error(err);
    return res.status(401).json({ message: 'Not authorized' });
  }
}

function requireWarRole(...roleNames) {
  return (req, res, next) => {
    if (!req.warUser) {
      return res.status(401).json({ message: 'Not authenticated' });
    }

    const role = req.warUser.role;
    if (role === 'owner') return next();

    if (!roleNames.length) {
      return res.status(403).json({ message: 'Forbidden: missing role' });
    }

    if (roleNames.includes(role)) return next();

    return res.status(403).json({
      message: 'Forbidden: missing role',
      role,
      required: roleNames,
    });
  };
}

module.exports = { protectWarUser, requireWarRole };
