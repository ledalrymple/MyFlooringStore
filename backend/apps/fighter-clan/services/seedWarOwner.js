const path = require('path');
const dotenv = require('dotenv');
const { connectDB } = require('../../../config/db');
const WarUser = require('../models/warUserModel');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

async function run() {
  try {
    await connectDB(process.env.MONGO_URI);

    const email = (process.env.WAR_OWNER_EMAIL || 'ledalrymple@gmail.com').toLowerCase().trim();
    const password = process.env.WAR_OWNER_PASSWORD || 'Cbc855d6cb';
    const name = (process.env.WAR_OWNER_NAME || 'Ledalrymple').trim();

    let user = await WarUser.findOne({ email }).select('+password');
    if (user) {
      if (password) user.password = password;
      if (name) user.name = name;
      user.role = 'owner';
      user.isActive = true;
      await user.save();
      console.log('Updated war owner user:', user.email);
    } else {
      user = await WarUser.create({
        email,
        password,
        name,
        role: 'owner',
        isActive: true,
      });
      console.log('Seeded war owner user:', user.email);
    }
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  }
}

run();
