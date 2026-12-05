// src/server.js
const env = require('./config/env'); // charge et valide le .env
const connectDB = require('./config/db');
const app = require('./app');

// Charge les modèles (et leurs index) au démarrage.
const models = [
  require('./models/User'),
  require('./models/Medicine'),
  require('./models/PatientMedication'),
  require('./models/CareLink'),
  require('./models/DoseLog'),
];
console.log('Modèles chargés :', models.map((m) => m.modelName).join(', '));

connectDB().then(() => {
  const server = app.listen(env.PORT, () => {
    console.log(`🚀 API DoseCare sur http://localhost:${env.PORT}`);
  });

  const shutdown = (signal) => {
    console.log(`\n${signal} reçu, arrêt du serveur…`);
    server.close(() => process.exit(0));
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
});
