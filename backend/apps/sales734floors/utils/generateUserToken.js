const jwt = require('jsonwebtoken');

function generateUserToken(res, user) {
  const secure = process.env.NODE_ENV === 'production';
  const sameSite = 'lax';
  const token = jwt.sign(
    { id: user._id, role: 'user', roles: user.roles || [] },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );

  const cookieDomain = process.env.COOKIE_DOMAIN || undefined;

  res.cookie('token', token, {
    httpOnly: true,
    sameSite,
    secure,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
    domain: cookieDomain,
  });

  return token;
}

module.exports = generateUserToken;
