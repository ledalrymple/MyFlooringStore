const User = require('../models/User');

const registerUser = async (email, password, name = '', roles = []) => {
  const user = await User.create({
    email: email.toLowerCase().trim(),
    password,
    name,
    roles: roles.length ? roles : ['owner'],
  });
  return user;
};

const loginUser = async (email, password) => {
  const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
  if (!user) throw new Error('Invalid credentials');
  const isMatch = await user.matchPassword(password);
  if (!isMatch) throw new Error('Invalid credentials');
  return user;
};

const getUserProfile = async (userId) => {
  const user = await User.findById(userId).select('-password');
  if (!user) throw new Error('User not found');
  return user;
};

const updateUserProfile = async (userId, update = {}) => {
  const u = await User.findById(userId).select('+password');
  if (!u) throw new Error('User not found');
  const allowed = [
    'name',
    'email',
    'password',
    'roles',
    'username',
    'status',
    'phone',
    'bio',
    'company',
    'title',
    'address',
    'avatarUrl',
  ];
  for (const key of Object.keys(update)) {
    if (allowed.includes(key)) {
      if (key === 'email' && typeof update[key] === 'string') {
        u[key] = update[key].toLowerCase().trim();
      } else if (key === 'username' && typeof update[key] === 'string') {
        u[key] = update[key].toLowerCase().trim();
      } else if (key === 'status' && typeof update[key] === 'string') {
        u[key] = update[key].toLowerCase().trim();
      } else {
        u[key] = update[key];
      }
    }
  }
  await u.save();
  return u;
};

module.exports = { registerUser, loginUser, getUserProfile, updateUserProfile };
