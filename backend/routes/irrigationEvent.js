const express = require('express');
const mongoose = require('mongoose');
const IrrigationEvent = require('../models/IrrigationEvent');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const { userId, configId, limit = 100, fromDate, toDate } = req.query;
    if (!userId) {
      return res.status(400).json({ message: 'userId es requerido' });
    }

    let validUserId;
    try {
      validUserId = new mongoose.Types.ObjectId(userId);
    } catch (e) {
      return res.status(400).json({ message: 'userId invalido' });
    }

    const query = { userId: validUserId };

    if (configId) {
      try {
        query.configId = new mongoose.Types.ObjectId(configId);
      } catch (e) {
        return res.status(400).json({ message: 'configId invalido' });
      }
    }

    if (fromDate || toDate) {
      query.timestamp = {};
      if (fromDate) query.timestamp.$gte = new Date(fromDate);
      if (toDate) query.timestamp.$lte = new Date(toDate);
    }

    const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 500);
    const events = await IrrigationEvent.find(query).sort({ timestamp: -1 }).limit(safeLimit).lean();
    return res.json(events);
  } catch (error) {
    return res.status(500).json({ message: 'Error al obtener eventos', error: error.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const { userId, configId, type, title, detail, metadata, timestamp } = req.body;
    if (!userId || !type || !title) {
      return res.status(400).json({ message: 'userId, type y title son requeridos' });
    }

    let validUserId;
    try {
      validUserId = new mongoose.Types.ObjectId(userId);
    } catch (e) {
      return res.status(400).json({ message: 'userId invalido' });
    }

    let validConfigId = null;
    if (configId) {
      try {
        validConfigId = new mongoose.Types.ObjectId(configId);
      } catch (e) {
        return res.status(400).json({ message: 'configId invalido' });
      }
    }

    const event = new IrrigationEvent({
      userId: validUserId,
      configId: validConfigId,
      type,
      title,
      detail,
      metadata: metadata && typeof metadata === 'object' ? metadata : {},
      timestamp: timestamp ? new Date(timestamp) : new Date()
    });

    await event.save();
    return res.status(201).json(event);
  } catch (error) {
    return res.status(500).json({ message: 'Error al crear evento', error: error.message });
  }
});

module.exports = router;
