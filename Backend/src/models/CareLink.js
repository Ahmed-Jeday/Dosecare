const mongoose = require('mongoose');

const careLinkSchema = new mongoose.Schema(
  {
    patient_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    monitor_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: { type: String, enum: ['surveillance', 'gestion'], required: true },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'refused', 'revoked'],
      default: 'pending',
      index: true,
    },
    invited_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

// Un seul lien actif (pending/accepted) entre 2 mêmes personnes
careLinkSchema.index(
  { patient_id: 1, monitor_id: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['pending', 'accepted'] } },
  }
);

module.exports = mongoose.model('CareLink', careLinkSchema, 'care_links');
