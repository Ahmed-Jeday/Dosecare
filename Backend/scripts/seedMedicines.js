require('dotenv').config();
const mongoose = require('mongoose');
const Medicine = require('../src/models/Medicine'); // Ajustez le chemin si nécessaire

const medicines = [
  {
    _id: 'MED-001',
    name: 'Paracetamol',
    dosage: '500 mg',
    form: 'comprimé',
    doses_per_day: 3,
    default_times: ['08:00', '14:00', '20:00'],
    qr_payload: 'dosecare://med/MED-001'
  },
  {
    _id: 'MED-002',
    name: 'Ibuprofen',
    dosage: '400 mg',
    form: 'comprimé',
    doses_per_day: 3,
    default_times: ['08:00', '14:00', '20:00'],
    qr_payload: 'dosecare://med/MED-002'
  },
  {
    _id: 'MED-003',
    name: 'Amoxicillin',
    dosage: '500 mg',
    form: 'gélule',
    doses_per_day: 3,
    default_times: ['08:00', '14:00', '20:00'],
    qr_payload: 'dosecare://med/MED-003'
  },
  {
    _id: 'MED-004',
    name: 'Vitamin C',
    dosage: '500 mg',
    form: 'comprimé',
    doses_per_day: 2,
    default_times: ['08:00', '20:00'],
    qr_payload: 'dosecare://med/MED-004'
  },
  {
    _id: 'MED-005',
    name: 'Cetirizine',
    dosage: '10 mg',
    form: 'comprimé',
    doses_per_day: 1,
    default_times: ['08:00'],
    qr_payload: 'dosecare://med/MED-005'
  },
  {
    _id: 'MED-006',
    name: 'Omeprazole',
    dosage: '20 mg',
    form: 'gélule',
    doses_per_day: 1,
    default_times: ['08:00'],
    qr_payload: 'dosecare://med/MED-006'
  },
  {
    _id: 'MED-007',
    name: 'Metformin',
    dosage: '850 mg',
    form: 'comprimé',
    doses_per_day: 2,
    default_times: ['08:00', '20:00'],
    qr_payload: 'dosecare://med/MED-007'
  },
  {
    _id: 'MED-008',
    name: 'Amlodipine',
    dosage: '5 mg',
    form: 'comprimé',
    doses_per_day: 1,
    default_times: ['08:00'],
    qr_payload: 'dosecare://med/MED-008'
  },
  {
    _id: 'MED-009',
    name: 'Aspirin',
    dosage: '100 mg',
    form: 'comprimé',
    doses_per_day: 1,
    default_times: ['08:00'],
    qr_payload: 'dosecare://med/MED-009'
  },
  {
    _id: 'MED-010',
    name: 'Vitamin D3',
    dosage: '1000 IU',
    form: 'capsule',
    doses_per_day: 1,
    default_times: ['08:00'],
    qr_payload: 'dosecare://med/MED-010'
  },
  {
    _id: 'MED-011',
    name: 'Magnesium',
    dosage: '300 mg',
    form: 'comprimé',
    doses_per_day: 2,
    default_times: ['08:00', '20:00'],
    qr_payload: 'dosecare://med/MED-011'
  },
  {
    _id: 'MED-012',
    name: 'Loratadine',
    dosage: '10 mg',
    form: 'comprimé',
    doses_per_day: 1,
    default_times: ['08:00'],
    qr_payload: 'dosecare://med/MED-012'
  }
];

const seedMedicines = async () => {
  try {
    // Connexion à MongoDB (la variable MONGO_URI doit être dans votre fichier .env)
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://admin:changeme123@127.0.0.1:27017/dosecare?authSource=admin');
    console.log('Connecté à MongoDB...');

    // Option 1 : Vider la collection avant d'insérer (utile en dev)
    await Medicine.deleteMany({});
    console.log('Anciens médicaments supprimés.');

    // Insertion des 12 médicaments
    await Medicine.insertMany(medicines);
    console.log('✅ Les 12 médicaments ont été insérés avec succès !');

    // Fermeture de la connexion
    process.exit(0);
  } catch (error) {
    console.error('❌ Erreur lors du seed :', error);
    process.exit(1);
  }
};

seedMedicines();