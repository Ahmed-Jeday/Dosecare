// src/controllers/medication.controller.js
// Module Patient Medications : ajout, consultation et arrêt.
const mongoose = require('mongoose');
const { z } = require('zod');
const Medicine = require('../models/Medicine');
const PatientMedication = require('../models/PatientMedication');
const DoseLog = require('../models/DoseLog');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const { resolvePatientAccess } = require('../services/access.service');
const { userRef } = require('../utils/serializers');
const {
  endOfDay,
  isValidDateOnly,
  isValidTime,
  parseDateOnly,
  startOfDay,
} = require('../utils/date');

const dateOnlyField = z
  .string()
  .refine(isValidDateOnly, { message: 'Date invalide (format YYYY-MM-DD)' });

const addMedicationSchema = z
  .object({
    medicine_id: z.string().trim().min(1).max(2048),
    doses_per_day: z.coerce.number().int().min(1).max(3).optional(),
    times: z
      .array(
        z.string().refine(isValidTime, { message: 'Heure invalide (format HH:MM)' })
      )
      .min(1)
      .max(3)
      .optional(),
    start_date: dateOnlyField.optional(),
    end_date: dateOnlyField.nullish(),
  })
  .strict();

const listQuerySchema = z
  .object({
    status: z.enum(['active', 'stopped']).optional(),
  })
  .strict();

const stopMedicationSchema = z
  .object({
    action: z.literal('stop'),
    end_date: dateOnlyField.optional(),
  })
  .strict();

function validationError(res, error) {
  return res.status(400).json({
    error: 'Données invalides',
    code: 'VALIDATION_ERROR',
    details: error.flatten().fieldErrors,
  });
}

function normalizeMedicineId(value) {
  return value.split('/').pop().trim().toUpperCase();
}

function medicineSummary(medicine) {
  return {
    id: medicine._id,
    name: medicine.name,
    dosage: medicine.dosage,
    form: medicine.form,
    default_times: medicine.default_times,
    qr_payload: medicine.qr_payload,
  };
}

function serializeMedication(medication, medicine) {
  return {
    id: String(medication._id),
    medicine_id: medication.medicine_id,
    medicine: medicine ? medicineSummary(medicine) : null,
    doses_per_day: medication.doses_per_day,
    times: medication.times,
    start_date: medication.start_date,
    end_date: medication.end_date,
    status: medication.status,
    added_by: userRef(medication.added_by),
    created_at: medication.created_at ?? medication.createdAt ?? null,
    updated_at: medication.updated_at ?? medication.updatedAt ?? null,
  };
}

/** GET /api/patients/:id/medications?status=active|stopped */
const listPatientMedications = asyncHandler(async (req, res) => {
  const parsed = listQuerySchema.safeParse(req.query);
  if (!parsed.success) return validationError(res, parsed.error);

  const access = await resolvePatientAccess(req.user, req.params.id);

  const filter = { patient_id: access.patient._id };
  if (parsed.data.status) filter.status = parsed.data.status;

  const medications = await PatientMedication.find(filter)
    .sort({ createdAt: -1 })
    .populate('added_by', 'full_name email role')
    .lean();

  const medicineIds = [...new Set(medications.map((m) => m.medicine_id))];
  const medicines = await Medicine.find({ _id: { $in: medicineIds } }).lean();
  const medicineMap = new Map(medicines.map((m) => [m._id, m]));

  res.json({
    medications: medications.map((medication) =>
      serializeMedication(medication, medicineMap.get(medication.medicine_id))
    ),
    total: medications.length,
  });
});

/**
 * POST /api/patients/:id/medications
 * body: { medicine_id, times?, doses_per_day?, start_date?, end_date? }
 *
 * Accessible au patient lui-même ou à un surveillant avec un lien de gestion.
 */
const addPatientMedication = asyncHandler(async (req, res) => {
  const parsed = addMedicationSchema.safeParse(req.body);
  if (!parsed.success) return validationError(res, parsed.error);

  const access = await resolvePatientAccess(req.user, req.params.id, { manage: true });

  const medicineId = normalizeMedicineId(parsed.data.medicine_id);
  const medicine = await Medicine.findById(medicineId);
  if (!medicine) {
    throw httpError(404, 'Médicament introuvable', 'MEDICINE_NOT_FOUND');
  }

  let times;
  if (parsed.data.times) {
    times = parsed.data.times;
    if (new Set(times).size !== times.length) {
      throw httpError(400, 'Les horaires doivent être uniques', 'DUPLICATE_TIMES');
    }
  } else {
    times = [...medicine.default_times];
  }

  if (times.length < 1 || times.length > 3) {
    throw httpError(400, '1 à 3 prises par jour sont autorisées', 'INVALID_TIMES');
  }

  if (parsed.data.doses_per_day && parsed.data.doses_per_day !== times.length) {
    throw httpError(
      400,
      'doses_per_day doit correspondre au nombre d’horaires',
      'DOSES_TIMES_MISMATCH'
    );
  }

  const startDate = parsed.data.start_date
    ? parseDateOnly(parsed.data.start_date)
    : startOfDay(new Date());

  const endDate = parsed.data.end_date
    ? endOfDay(parseDateOnly(parsed.data.end_date))
    : null;

  if (endDate && endDate < startDate) {
    throw httpError(400, 'La date de fin doit suivre la date de début', 'INVALID_DATE_RANGE');
  }

  const existing = await PatientMedication.findOne({
    patient_id: access.patient._id,
    medicine_id: medicine._id,
    status: 'active',
  });

  if (existing) {
    throw httpError(
      409,
      'Ce médicament est déjà dans la liste active du patient',
      'MEDICATION_ALREADY_ACTIVE'
    );
  }

  const medication = await PatientMedication.create({
    patient_id: access.patient._id,
    medicine_id: medicine._id,
    doses_per_day: times.length,
    times: [...times].sort(),
    start_date: startDate,
    end_date: endDate,
    status: 'active',
    added_by: req.user._id,
  });

  const populated = await PatientMedication.findById(medication._id)
    .populate('added_by', 'full_name email role')
    .lean();

  res.status(201).json({
    medication: serializeMedication(populated, medicine),
  });
});

/**
 * PATCH /api/patients/:id/medications/:medicationId
 * body: { action: "stop", end_date?: "YYYY-MM-DD" }
 */
const stopPatientMedication = asyncHandler(async (req, res) => {
  const parsed = stopMedicationSchema.safeParse(req.body);
  if (!parsed.success) return validationError(res, parsed.error);

  if (!mongoose.isValidObjectId(req.params.medicationId)) {
    throw httpError(400, 'Identifiant de médicament invalide', 'INVALID_MEDICATION_ID');
  }

  const access = await resolvePatientAccess(req.user, req.params.id, { manage: true });

  const medication = await PatientMedication.findOne({
    _id: req.params.medicationId,
    patient_id: access.patient._id,
  });

  if (!medication) {
    throw httpError(404, 'Médicament du patient introuvable', 'MEDICATION_NOT_FOUND');
  }

  const medicine = await Medicine.findById(medication.medicine_id);
  const populated = await PatientMedication.findById(medication._id)
    .populate('added_by', 'full_name email role')
    .lean();

  if (medication.status === 'stopped') {
    return res.json({
      medication: serializeMedication(populated, medicine),
      already_stopped: true,
    });
  }

  const endDate = parsed.data.end_date
    ? endOfDay(parseDateOnly(parsed.data.end_date))
    : new Date();

  if (endDate < medication.start_date) {
    throw httpError(400, 'La date d’arrêt précède le début du traitement', 'INVALID_DATE_RANGE');
  }

  medication.status = 'stopped';
  medication.end_date = endDate;
  await medication.save();

  // Les prises futures non confirmées ne doivent pas être comptées comme manquées.
  await DoseLog.deleteMany({
    patient_medication_id: medication._id,
    status: 'pending',
    scheduled_at: { $gt: endDate },
  });

  const refreshed = await PatientMedication.findById(medication._id)
    .populate('added_by', 'full_name email role')
    .lean();

  res.json({ medication: serializeMedication(refreshed, medicine) });
});

module.exports = {
  listPatientMedications,
  addPatientMedication,
  stopPatientMedication,
};
