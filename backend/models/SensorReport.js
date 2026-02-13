const mongoose = require('mongoose');

const sensorReportSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  configId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PlantConfig',
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true
  },
  temperatura: {
    type: Number,
    default: 0
  },
  humedad: {
    type: Number,
    default: 0
  },
  configName: String,
  notes: String
}, { timestamps: true });

module.exports = mongoose.model('SensorReport', sensorReportSchema);
