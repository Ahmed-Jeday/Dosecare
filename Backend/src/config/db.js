// src/config/db.js
const mongoose = require('mongoose');
const env = require('./env');

async function connectDB() {
  try {
    await mongoose.connect(env.MONGO_URI);
    console.log(`✅ MongoDB connecté (${mongoose.connection.name})`);
  } catch (err) {
    console.error('❌ Erreur de connexion MongoDB :', err.message);
    process.exit(1);
  }
}

module.exports = connectDB;
