// scripts/sync-indexes.js
// Recrée les index Mongoose (utile après un changement de schéma, ex. supabase_uid sparse).
// Usage : npm run db:sync-indexes
const env = require('../src/config/env');
const mongoose = require('mongoose');

const models = [
  require('../src/models/User'),
  require('../src/models/Medicine'),
  require('../src/models/PatientMedication'),
  require('../src/models/CareLink'),
  require('../src/models/DoseLog'),
];

async function main() {
  await mongoose.connect(env.MONGO_URI);
  console.log(`Connecté à ${mongoose.connection.name}`);

  for (const model of models) {
    const dropped = await model.syncIndexes();
    console.log(`${model.modelName}: index synchronisés${dropped.length ? ` (supprimés: ${dropped.join(', ')})` : ''}`);
  }

  await mongoose.disconnect();
  console.log('✅ Terminé');
}

main().catch((err) => {
  console.error('❌', err.message);
  process.exit(1);
});
