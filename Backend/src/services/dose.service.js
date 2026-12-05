// src/services/dose.service.js
// Génération idempotente des doses quotidiennes et mise à jour des statuts.
const DoseLog = require('../models/DoseLog');
const PatientMedication = require('../models/PatientMedication');
const Medicine = require('../models/Medicine');
const {
  addDays,
  endOfDay,
  formatDateOnly,
  formatTime,
  scheduledAt,
  startOfDay,
} = require('../utils/date');

/**
 * Crée (si besoin) une DoseLog par heure de prise pour les médicaments actifs
 * du patient à la date donnée. L'index unique (patient_medication_id,
 * scheduled_at) garantit l'idempotence, y compris en cas d'appels concurrents.
 */
async function ensureDosesForDate(patientId, day) {
  const dayStart = startOfDay(day);
  const dayEnd = endOfDay(day);

  const medications = await PatientMedication.find({
    patient_id: patientId,
    status: 'active',
    start_date: { $lte: dayEnd },
    $or: [{ end_date: null }, { end_date: { $gte: dayStart } }],
  }).lean();

  if (!medications.length) return;

  const operations = [];
  for (const medication of medications) {
    for (const time of medication.times) {
      const when = scheduledAt(day, time);
      operations.push({
        updateOne: {
          filter: {
            patient_medication_id: medication._id,
            scheduled_at: when,
          },
          update: {
            $setOnInsert: {
              patient_id: patientId,
              patient_medication_id: medication._id,
              scheduled_at: when,
              status: 'pending',
            },
          },
          upsert: true,
        },
      });
    }
  }

  try {
    await DoseLog.bulkWrite(operations, { ordered: false });
  } catch (err) {
    // Deux générations simultanées : l'index unique a fait son travail.
    const writeErrors = err.writeErrors || [];
    const onlyDuplicates =
      err.code === 11000 ||
      (writeErrors.length > 0 && writeErrors.every((e) => e.code === 11000));
    if (!onlyDuplicates) throw err;
  }
}

/** Génère les doses jour par jour sur une période (bornée par le contrôleur). */
async function ensureDosesForRange(patientId, from, to) {
  for (let day = startOfDay(from); day <= to; day = addDays(day, 1)) {
    await ensureDosesForDate(patientId, day);
  }
}

/**
 * Toute dose encore "pending" avant `before` (jour local) est considérée manquée.
 * Les doses du jour même restent pending jusqu'au lendemain.
 */
async function markMissedBefore(patientId, before) {
  await DoseLog.updateMany(
    {
      patient_id: patientId,
      status: 'pending',
      scheduled_at: { $lt: startOfDay(before) },
    },
    { $set: { status: 'missed' } }
  );
}

async function serializeDoses(doses) {
  if (!doses.length) return [];

  const medicationIds = [...new Set(doses.map((d) => String(d.patient_medication_id)))];
  const medications = await PatientMedication.find({ _id: { $in: medicationIds } }).lean();
  const medicationMap = new Map(medications.map((m) => [String(m._id), m]));

  const medicineIds = [...new Set(medications.map((m) => m.medicine_id))];
  const medicines = await Medicine.find({ _id: { $in: medicineIds } }).lean();
  const medicineMap = new Map(medicines.map((m) => [m._id, m]));

  return doses.map((dose) => {
    const medication = medicationMap.get(String(dose.patient_medication_id));
    const medicine = medication ? medicineMap.get(medication.medicine_id) : null;

    return {
      id: String(dose._id),
      patient_medication_id: String(dose.patient_medication_id),
      medicine: medicine
        ? {
            id: medicine._id,
            name: medicine.name,
            dosage: medicine.dosage,
            form: medicine.form,
          }
        : null,
      date: formatDateOnly(dose.scheduled_at),
      time: formatTime(dose.scheduled_at),
      scheduled_at: dose.scheduled_at,
      confirmed_at: dose.confirmed_at,
      status: dose.status,
    };
  });
}

async function getDosesForDate(patientId, day) {
  const doses = await DoseLog.find({
    patient_id: patientId,
    scheduled_at: { $gte: startOfDay(day), $lte: endOfDay(day) },
  })
    .sort({ scheduled_at: 1 })
    .lean();

  return serializeDoses(doses);
}

function countDoses(doses) {
  const counts = { pending: 0, confirmed: 0, late: 0, missed: 0, total: doses.length };
  for (const dose of doses) {
    if (counts[dose.status] !== undefined) counts[dose.status] += 1;
  }
  return counts;
}

module.exports = {
  ensureDosesForDate,
  ensureDosesForRange,
  markMissedBefore,
  serializeDoses,
  getDosesForDate,
  countDoses,
};
