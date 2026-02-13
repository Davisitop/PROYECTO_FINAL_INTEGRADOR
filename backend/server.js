const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const plantConfigRoutes = require('./routes/plantConfig');
const userRoutes = require('./routes/user');
const sensorReportRoutes = require('./routes/sensorReport');
const irrigationEventRoutes = require('./routes/irrigationEvent');
const decisionRoutes = require('./routes/decision');
const adminRoutes = require('./routes/admin');
const User = require('./models/User');

const app = express();
app.use(cors());
app.use(express.json());

mongoose
  .connect(process.env.MONGODB_URI)
  .then(async () => {
    console.log('Connected to MongoDB');
    await ensureAdminUser();
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err.message);
  });

app.get('/', (_req, res) => {
  res.json({ message: 'ECO RIEGO Backend API running', timestamp: new Date() });
});

app.use('/api/plantConfig', plantConfigRoutes);
app.use('/api/user', userRoutes);
app.use('/api/sensorReport', sensorReportRoutes);
app.use('/api/irrigationEvent', irrigationEventRoutes);
app.use('/api/decision', decisionRoutes);
app.use('/api/admin', adminRoutes);

app.listen(3000, () => {
  console.log('Server running on http://localhost:3000');
});

async function ensureAdminUser() {
  try {
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@ecoriego.local';
    const adminPassword = process.env.ADMIN_PASSWORD || 'Admin12345';
    const adminUsername = process.env.ADMIN_USERNAME || 'admin';

    const existing = await User.findOne({ email: adminEmail });
    if (existing) {
      if (existing.role !== 'admin') {
        existing.role = 'admin';
        await existing.save();
      }
      console.log(`Admin ready: ${adminEmail}`);
      return;
    }

    const hashedPassword = await bcrypt.hash(adminPassword, 10);
    await User.create({
      username: adminUsername,
      email: adminEmail,
      password: hashedPassword,
      role: 'admin'
    });
    console.log(`Admin created: ${adminEmail}`);
  } catch (error) {
    console.error('Admin seed error:', error.message);
  }
}
