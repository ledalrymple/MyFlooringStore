const Customer = require('../models/customerModel');
const Quote = require('../models/Quote');

async function quickSignup({ name, phone, purposes = [], notes = '', address = '', zip = '', city = '', state = '' }) {
  const cleanPhone = phone.replace(/\D/g, '');
  const phoneRaw = phone.trim();

  let customer = await Customer.findOne({ phone: { $in: [phoneRaw, cleanPhone] } });
  let newCustomer = false;
  if (!customer) {
    const tempEmail = `${cleanPhone}@quick.local`;
    customer = await Customer.create({
      name: name.trim(),
      phone: cleanPhone,
      email: tempEmail,
      purposes,
      notes,
      address: address || '',
      zip: zip || '',
      city: city || '',
      state: state || '',
      password: cleanPhone,
    });
    newCustomer = true;
  } else {
    customer.purposes = Array.from(new Set([...(customer.purposes || []), ...purposes]));
    if (notes) customer.notes = notes;
    customer.phone = customer.phone || cleanPhone;
    if (address) customer.address = address;
    if (zip) customer.zip = zip;
    if (city) customer.city = city;
    if (state) customer.state = state;
    await customer.save();
  }

  return { customer, newCustomer };
}

async function registerCustomer(data) {
  const { name, email, phone, address = '', zip = '', city = '', state = '', password, image = '' } = data;
  const customer = await Customer.create({ name, email, phone, address, zip, city, state, image, password });
  return customer;
}

async function loginCustomer({ email, phone, password }) {
  const query = email ? { email: email.toLowerCase().trim() } : phone ? { phone: phone.trim() } : null;
  if (!query) throw new Error('Email or phone is required');

  const customer = await Customer.findOne(query).select('+password');
  if (!customer) throw new Error('Invalid credentials');
  const isMatch = await customer.matchPassword(password || '');
  if (!isMatch) throw new Error('Invalid credentials');
  return customer;
}

async function getCustomerProfile(customerId) {
  const customer = await Customer.findById(customerId).select('-password');
  if (!customer) throw new Error('Customer not found');

  const quoteCounts = await Quote.aggregate([
    { $match: { customer: customer._id } },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        active: { $sum: { $cond: [{ $in: ['$status', ['draft', 'sent', 'accepted']] }, 1, 0] } },
        closed: { $sum: { $cond: [{ $in: ['$status', ['rejected', 'expired']] }, 1, 0] } },
      },
    },
  ]);

  return { customer, quoteCounts: quoteCounts[0] || { total: 0, active: 0, closed: 0 } };
}

async function updateCustomerProfile(customerId, update) {
  const c = await Customer.findById(customerId).select('+password');
  if (!c) throw new Error('Customer not found');

  const allowed = ['name','email','phone','address','zip','city','state','image','password'];
  for (const key of Object.keys(update)) {
    if (allowed.includes(key)) c[key] = update[key];
  }

  await c.save();
  return c;
}

async function adminGetCustomer(id) {
  const customer = await Customer.findById(id).select('-password');
  return customer;
}

async function adminUpdateCustomer(id, update) {
  const updateObj = { ...update };
  if (updateObj.email) updateObj.email = updateObj.email.toLowerCase().trim();
  if (updateObj.phone) updateObj.phone = updateObj.phone.trim();
  const customer = await Customer.findByIdAndUpdate(id, updateObj, { new: true, runValidators: true, select: '-password' });
  return customer;
}

async function adminDeleteCustomer(id) {
  const deleted = await Customer.findByIdAndDelete(id);
  return deleted;
}

module.exports = {
  quickSignup,
  registerCustomer,
  loginCustomer,
  getCustomerProfile,
  updateCustomerProfile,
  adminGetCustomer,
  adminUpdateCustomer,
  adminDeleteCustomer,
};
