const mongoose = require('mongoose');

const medicineSchema = new mongoose.Schema({
  _id: { type: String, required: true }, // ex: "MED-001"
  name: { type: String, required: true, trim: true },
  dosage: { type: String, required: true }, // ex: "500 mg"
  form: { type: String, required: true },   // comprimé, gélule, capsule…
  doses_per_day: { type: Number, enum: [1, 2, 3], required: true },
  default_times: { type: [String], required: true }, // ["08:00","14:00","20:00"]
  qr_payload: { type: String, required: true },      // "dosecare://med/MED-001"
});

module.exports = mongoose.model('Medicine', medicineSchema, 'medicines');