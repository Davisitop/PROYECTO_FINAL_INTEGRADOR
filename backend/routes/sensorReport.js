const express = require('express');
const SensorReport = require('../models/SensorReport');
const mongoose = require('mongoose');
const router = express.Router();

// Obtener reportes de un usuario en un rango de fechas
router.get('/', async (req, res) => {
  try {
    const { userId, startDate, endDate, fromDate, toDate, configId } = req.query;
    
    // Validar que userId esté presente
    if (!userId) {
      return res.status(400).json({ message: 'userId es requerido' });
    }

    let query = {};
    
    // Convertir userId a ObjectId válido
    try {
      query.userId = new mongoose.Types.ObjectId(userId);
    } catch (e) {
      return res.status(400).json({ message: 'userId inválido' });
    }
    
    if (configId) {
      try {
        query.configId = new mongoose.Types.ObjectId(configId);
      } catch (e) {
        return res.status(400).json({ message: 'configId inválido' });
      }
    }

    // Aceptar tanto startDate/endDate como fromDate/toDate
    const start = startDate || fromDate;
    const end = endDate || toDate;

    if (start || end) {
      query.timestamp = {};
      if (start) {
        query.timestamp.$gte = new Date(start);
      }
      if (end) {
        query.timestamp.$lte = new Date(end);
      }
    }

    const reports = await SensorReport.find(query).sort({ timestamp: -1 });
    res.json(reports);
  } catch (err) {
    console.error('❌ Error en GET /api/sensorReport:', err);
    res.status(500).json({ message: 'Error al obtener reportes', error: err.message });
  }
});

// Crear nuevo reporte
router.post('/', async (req, res) => {
  try {
    const { userId, configId, temperatura, humedad, configName, notes } = req.body;

    // Validar campos requeridos
    if (!userId || !configId) {
      return res.status(400).json({ message: 'userId y configId son requeridos' });
    }

    // Convertir IDs a ObjectId válido
    let validUserId, validConfigId;
    try {
      validUserId = new mongoose.Types.ObjectId(userId);
      validConfigId = new mongoose.Types.ObjectId(configId);
    } catch (e) {
      return res.status(400).json({ message: 'userId o configId inválidos' });
    }

    const report = new SensorReport({
      userId: validUserId,
      configId: validConfigId,
      temperatura,
      humedad,
      configName,
      notes,
      timestamp: new Date()
    });

    await report.save();
    res.status(201).json(report);
  } catch (err) {
    console.error('❌ Error en POST /api/sensorReport:', err);
    res.status(500).json({ message: 'Error al crear reporte', error: err.message });
  }
});

module.exports = router;
