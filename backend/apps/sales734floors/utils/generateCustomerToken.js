const jwt = require('jsonwebtoken');

function generateCustomerToken(res, customerOrId) {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured');
  }

  const id = customerOrId && customerOrId._id ? customerOrId._id : customerOrId;
  const email = customerOrId && customerOrId.email ? customerOrId.email : undefined;

  const payload = {
    id,
    email,
    userType: 'customer',
    role: 'customer',
  };

  const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '7d' });

  res.cookie('customerToken', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in milliseconds
    path: '/',
  });

  return token;
}

module.exports = generateCustomerToken;
