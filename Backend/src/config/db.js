
// src/config/db.js
const mongoose = require('mongoose');
const env = require('./env');

async function connectDB() {
  try {
    const uri = env.MONGO_URI;

    console.log('MongoDB diagnostic:', {
      exists: Boolean(uri),
      type: typeof uri,
      length: uri?.length,
      startsWithMongoDB: uri?.startsWith('mongodb://'),
      startsWithMongoDBSRV: uri?.startsWith('mongodb+srv://'),
      firstCharacters: uri?.slice(0, 15),
    });

    if (typeof uri !== 'string' ||
        !/^mongodb(\+srv)?:\/\//.test(uri)) {
      throw new Error('MONGO_URI has an invalid format');
    }

    await mongoose.connect(uri);

    console.log(`✅ MongoDB connecté (${mongoose.connection.name})`);
  } catch (err) {
    console.error('❌ Erreur MongoDB:', err.message);
    process.exit(1);
  }
}

module.exports = connectDB;
