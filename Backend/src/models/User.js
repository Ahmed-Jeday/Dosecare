const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  // Présent uniquement pour les comptes créés via Supabase.
  supabase_uid: {
    type: String,
    unique: true,
    sparse: true,
    index: true,
  },
  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
    unique: true,
    index: true,
  },
  full_name: { type: String, required: true, trim: true },
  role: {
    type: String,
    enum: ['doctor', 'patient'],
    default: 'patient',
    required: true,
  },
  age: { type: Number, default: null, min: 0, max: 130 },
  // Hash scrypt pour les comptes locaux. Jamais renvoyé par défaut.
  password_hash: { type: String, default: null, select: false },
  auth_provider: {
    type: String,
    enum: ['local', 'supabase'],
    default: 'local',
    required: true,
  },
  created_at: { type: Date, default: Date.now },
});

userSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.password_hash;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema, 'users');
