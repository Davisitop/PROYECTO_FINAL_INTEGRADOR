const express = require('express');
const router = express.Router();
const PlantConfig = require('../models/PlantConfig');

const toBooleanOrUndefined = (value) => {
  if (value == null) return undefined;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;
  if (typeof value === 'string') {
    const normalized = value.toLowerCase().trim();
    if (normalized === 'true' || normalized === '1' || normalized === 'si') return true;
    if (normalized === 'false' || normalized === '0' || normalized === 'no') return false;
  }
  return undefined;
};

// GET all configs (o por usuario)
// GET all configs (o por usuario, con populate opcional)
router.get('/', async (req, res) => {
  try {
    const query = req.query.userId ? { userId: req.query.userId } : {};
    const configs = await PlantConfig.find(query).populate('userId', 'username email');
    res.json(configs);
  } catch (err) {
    res.status(500).json({ message: 'Error al obtener configuraciones.' });
  }
});

// POST new config
// POST new config (requiere userId y plantType)
router.post('/', async (req, res) => {
  try {
    console.log('PlantConfig body:', req.body);
    const {
      userId,
      name,
      plantCategory,
      humidityThreshold,
      humidityMax,
      temperatureThreshold,
      plantType,
      waterNeedCategory,
      irrigationDurationSec,
      minIntervalBetweenIrrigationMin,
      allowNightIrrigation,
      rainProtectionEnabled,
      systemMode,
      ledMode
    } = req.body;
    if (!userId || !name || humidityThreshold == null || temperatureThreshold == null || !plantType) {
      return res.status(400).json({ message: 'Faltan campos obligatorios.' });
    }
    const config = new PlantConfig({
      userId,
      name,
      plantCategory,
      humidityThreshold,
      humidityMax,
      temperatureThreshold,
      plantType,
      waterNeedCategory,
      irrigationDurationSec,
      minIntervalBetweenIrrigationMin,
      allowNightIrrigation,
      rainProtectionEnabled,
      systemMode,
      ledMode
    });
    await config.save();
    res.json(config);
  } catch (err) {
    res.status(500).json({ message: 'Error al guardar la configuración.' });
  }
});

// PUT update config
router.put('/:id', async (req, res) => {
  try {
    const {
      name,
      plantCategory,
      humidityThreshold,
      humidityMax,
      temperatureThreshold,
      plantType,
      waterNeedCategory,
      irrigationDurationSec,
      minIntervalBetweenIrrigationMin,
      allowNightIrrigation,
      rainProtectionEnabled,
      systemMode,
      ledMode,
      programState,
      lastWatered
    } = req.body;
    
    const toNumberOrUndefined = (value) => {
      if (value == null || value === '') return undefined;
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : undefined;
    };

    const updatePayload = {
      name,
      plantCategory,
      humidityThreshold: toNumberOrUndefined(humidityThreshold),
      humidityMax: toNumberOrUndefined(humidityMax),
      temperatureThreshold: toNumberOrUndefined(temperatureThreshold),
      plantType,
      waterNeedCategory,
      irrigationDurationSec: toNumberOrUndefined(irrigationDurationSec),
      minIntervalBetweenIrrigationMin: toNumberOrUndefined(minIntervalBetweenIrrigationMin),
      allowNightIrrigation: toBooleanOrUndefined(allowNightIrrigation),
      rainProtectionEnabled: toBooleanOrUndefined(rainProtectionEnabled),
      systemMode: systemMode == null ? undefined : String(systemMode).toUpperCase(),
      ledMode: ledMode == null ? undefined : String(ledMode).toUpperCase(),
      programState: toBooleanOrUndefined(programState),
      lastWatered
    };

    Object.keys(updatePayload).forEach((key) => {
      if (updatePayload[key] === undefined) {
        delete updatePayload[key];
      }
    });

    const updatedConfig = await PlantConfig.findByIdAndUpdate(req.params.id, updatePayload, {
      new: true,
      runValidators: true
    });
    
    if (!updatedConfig) {
      return res.status(404).json({ message: 'Configuración no encontrada.' });
    }
    
    res.json(updatedConfig);
  } catch (err) {
    console.error('Error al actualizar configuración:', err);
    res.status(500).json({ message: 'Error al actualizar la configuración.', error: err.message });
  }
});

// DELETE config
router.delete('/:id', async (req, res) => {
  try {
    const deletedConfig = await PlantConfig.findByIdAndDelete(req.params.id);
    
    if (!deletedConfig) {
      return res.status(404).json({ message: 'Configuración no encontrada.' });
    }
    
    res.json({ success: true, message: 'Configuración eliminada correctamente.' });
  } catch (err) {
    console.error('Error al eliminar configuración:', err);
    res.status(500).json({ message: 'Error al eliminar la configuración.', error: err.message });
  }
});

module.exports = router;
