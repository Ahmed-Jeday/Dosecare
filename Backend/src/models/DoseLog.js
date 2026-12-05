const mongoose = require('mongoose');

const doseLogSchema = new mongoose.Schema(
  {
    patient_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    patient_medication_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PatientMedication',
      required: true,
    },
    scheduled_at: { type: Date, required: true },
    confirmed_at: { type: Date, default: null },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'late', 'missed'],
      default: 'pending',
      index: true,
    },
  },
  { timestamps: true }
);

// Empêche de générer 2 fois la même dose (idempotence de ensureDoses)
doseLogSchema.index(
  { patient_medication_id: 1, scheduled_at: 1 },
  { unique: true }
);

// Requête rapide « doses du jour »
doseLogSchema.index({ patient_id: 1, scheduled_at: 1 });

module.exports = mongoose.model('DoseLog', doseLogSchema, 'dose_logs');