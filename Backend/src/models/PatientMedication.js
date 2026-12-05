const mongoose = require('mongoose');

const patientMedicationSchema = new mongoose.Schema(
  {
    patient_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    medicine_id: { type: String, ref: 'Medicine', required: true },
    doses_per_day: { type: Number, enum: [1, 2, 3], required: true },
    times: { type: [String], required: true },
    start_date: { type: Date, default: Date.now },
    end_date: { type: Date, default: null },
    status: { type: String, enum: ['active', 'stopped'], default: 'active' },
    added_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

// Consultation rapide de la liste d'un patient (actifs ou historique).
patientMedicationSchema.index({ patient_id: 1, status: 1 });

module.exports = mongoose.model(
  'PatientMedication',
  patientMedicationSchema,
  'patient_medications'
);