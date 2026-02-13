const mongoose = require('mongoose');

const irrigationEventSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    configId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PlantConfig',
      default: null,
      index: true
    },
    type: {
      type: String,
      enum: ['irrigation', 'mode', 'rain', 'decision', 'system'],
      required: true
    },
    title: { type: String, required: true },
    detail: { type: String, default: '' },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    timestamp: { type: Date, default: Date.now, index: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model('IrrigationEvent', irrigationEventSchema);
