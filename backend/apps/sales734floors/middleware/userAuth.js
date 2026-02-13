const jwt = require('jsonwebtoken');
const User = require('../models/User');
const customerProtect = require('./customerProtect');
async function protectUser(req, res, next) {
  try {
    const bearer = req.headers.authorization;
    const headerToken = bearer && bearer.startsWith('Bearer ') ? bearer.slice(7) : null;
    const token = req.cookies?.token || headerToken || req.headers['x-token'];
    if (!token) return res.status(401).json({ message: 'Not authorized (no user token)' });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded || decoded.role !== 'user') {
      return res.status(401).json({ message: 'Not authorized (invalid role)' });
    }

    const user = await User.findById(decoded.id).select('-password');
    if (!user) return res.status(401).json({ message: 'User not found' });

    req.user = user;
    next();
  } catch (err) {
    console.error(err);
    return res.status(401).json({ message: 'Not authorized' });
  }
}

module.exports = {
  protectUser,
  protectCustomer: customerProtect,
};
