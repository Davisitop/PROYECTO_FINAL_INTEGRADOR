const mongoose = require('mongoose');
require('dotenv').config();

const User = require('../models/User');

async function run() {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGODB_URI no esta definido en .env');
  }

  await mongoose.connect(mongoUri);
  console.log('Conectado a MongoDB');

  const users = await User.find({
    $or: [{ createdAt: { $exists: false } }, { updatedAt: { $exists: false } }]
  }).select('_id createdAt updatedAt');

  if (!users.length) {
    console.log('No hay usuarios pendientes de backfill.');
    await mongoose.disconnect();
    return;
  }

  let updated = 0;
  for (const user of users) {
    const fallbackDate = user._id.getTimestamp ? user._id.getTimestamp() : new Date();
    const createdAt = user.createdAt || fallbackDate;
    const updatedAt = user.updatedAt || createdAt;

    await User.updateOne({ _id: user._id }, { $set: { createdAt, updatedAt } });
    updated += 1;
  }

  console.log(`Usuarios actualizados: ${updated}`);
  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error('Error en backfill:', err.message);
  try {
    await mongoose.disconnect();
  } catch (_e) {}
  process.exit(1);
});
