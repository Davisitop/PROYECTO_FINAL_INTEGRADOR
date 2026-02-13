const mongoose = require('mongoose');
const PlantConfigSchema = new mongoose.Schema({
  name: { type: String, required: true },
  plantCategory: {
    type: String,
    enum: [
      'INDOOR_ORNAMENTAL',
      'AROMATIC_HERBS',
      'FRUIT_VEGETABLES',
      'LEAFY_VEGETABLES',
      'SUCCULENTS',
      'OUTDOOR_GENERAL',
      'CUSTOM'
    ],
    default: 'INDOOR_ORNAMENTAL'
  },
  humidityThreshold: { type: Number, required: true },
  humidityMax: { type: Number, default: 80 },
  temperatureThreshold: { type: Number, required: true },
  plantType: { type: String, required: true },
  waterNeedCategory: { type: String, enum: ['LOW', 'MODERATE', 'HIGH', 'CUSTOM'], default: 'MODERATE' },
  irrigationDurationSec: { type: Number, default: 30 },
  minIntervalBetweenIrrigationMin: { type: Number, default: 240 },
  allowNightIrrigation: { type: Boolean, default: false },
  rainProtectionEnabled: { type: Boolean, default: true },
  systemMode: { type: String, enum: ['AUTO', 'OFF'], default: 'AUTO' },
  ledMode: { type: String, enum: ['ECO', 'STATUS', 'SCHEDULED', 'MANUAL'], default: 'ECO' },
  programState: { type: Boolean, default: true },
  lastWatered: { type: Date, default: null },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
});
module.exports = mongoose.model('PlantConfig', PlantConfigSchema);
