const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const SensorReport = require('../models/SensorReport');
const IrrigationEvent = require('../models/IrrigationEvent');

const router = express.Router();

const authAdmin = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
      return res.status(401).json({ message: 'Token requerido' });
    }

    const payload = jwt.verify(token, 'secretkey');
    const user = await User.findById(payload.userId).lean();
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Acceso solo para administradores' });
    }

    req.adminUser = user;
    return next();
  } catch (error) {
    return res.status(401).json({ message: 'Token invalido', error: error.message });
  }
};

router.get('/users', authAdmin, async (_req, res) => {
  try {
    const users = await User.find({}, { password: 0 }).sort({ createdAt: -1 }).lean();
    return res.json(users);
  } catch (error) {
    return res.status(500).json({ message: 'Error al obtener usuarios', error: error.message });
  }
});

router.put('/users/:id', authAdmin, async (req, res) => {
  try {
    const { username, email, role } = req.body || {};
    const update = {};

    if (typeof username === 'string' && username.trim().length >= 3) {
      update.username = username.trim();
    }

    if (typeof email === 'string' && email.trim().length > 0) {
      update.email = email.trim().toLowerCase();
    }

    if (role === 'user' || role === 'admin') {
      update.role = role;
    }

    if (!Object.keys(update).length) {
      return res.status(400).json({ message: 'No hay campos validos para actualizar' });
    }

    if (String(req.adminUser._id) === String(req.params.id) && update.role === 'user') {
      return res.status(400).json({ message: 'No puedes quitarte el rol admin a ti mismo' });
    }

    const updated = await User.findByIdAndUpdate(req.params.id, { $set: update }, { new: true, runValidators: true })
      .select('-password')
      .lean();

    if (!updated) {
      return res.status(404).json({ message: 'Usuario no encontrado' });
    }

    return res.json(updated);
  } catch (error) {
    return res.status(500).json({ message: 'Error al actualizar usuario', error: error.message });
  }
});

router.delete('/users/:id', authAdmin, async (req, res) => {
  try {
    const targetId = req.params.id;
    if (String(req.adminUser._id) === String(targetId)) {
      return res.status(400).json({ message: 'No puedes eliminar tu propio usuario administrador' });
    }

    const deleted = await User.findByIdAndDelete(targetId);
    if (!deleted) {
      return res.status(404).json({ message: 'Usuario no encontrado' });
    }

    return res.json({ success: true, message: 'Usuario eliminado' });
  } catch (error) {
    return res.status(500).json({ message: 'Error al eliminar usuario', error: error.message });
  }
});

router.get('/reports/summary', authAdmin, async (_req, res) => {
  try {
    const [totalUsers, totalReports, totalEvents, latestReports, latestEvents] = await Promise.all([
      User.countDocuments(),
      SensorReport.countDocuments(),
      IrrigationEvent.countDocuments(),
      SensorReport.find({}).sort({ timestamp: -1 }).limit(40).lean(),
      IrrigationEvent.find({}).sort({ timestamp: -1 }).limit(40).lean()
    ]);

    return res.json({
      totals: {
        users: totalUsers,
        reports: totalReports,
        events: totalEvents
      },
      latestReports,
      latestEvents
    });
  } catch (error) {
    return res.status(500).json({ message: 'Error al obtener resumen admin', error: error.message });
  }
});

router.get('/reports', authAdmin, async (req, res) => {
  try {
    const { userId, fromDate, toDate, limit = 500 } = req.query;
    const query = {};

    if (userId) {
      query.userId = userId;
    }

    if (fromDate || toDate) {
      query.timestamp = {};
      if (fromDate) query.timestamp.$gte = new Date(fromDate);
      if (toDate) query.timestamp.$lte = new Date(toDate);
    }

    const safeLimit = Math.min(Math.max(Number(limit) || 500, 1), 2000);
    const reports = await SensorReport.find(query)
      .sort({ timestamp: -1 })
      .limit(safeLimit)
      .populate('userId', 'username email role')
      .lean();

    return res.json(reports);
  } catch (error) {
    return res.status(500).json({ message: 'Error al obtener reportes admin', error: error.message });
  }
});

module.exports = router;
