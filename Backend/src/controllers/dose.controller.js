// src/controllers/dose.controller.js
// Module Dose Management : génération du jour, consultation et confirmation.
const mongoose = require('mongoose');
const { z } = require('zod');
const env = require('../config/env');
const DoseLog = require('../models/DoseLog');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const { resolvePatientAccess } = require('../services/access.service');
const {
  countDoses,
  ensureDosesForDate,
  getDosesForDate,
  markMissedBefore,
  serializeDoses,
} = require('../services/dose.service');
const { formatDateOnly, isValidDateOnly, parseDateOnly, startOfDay } = require('../utils/date');

const listQuerySchema = z
  .object({
    date: z
      .string()
      .refine(isValidDateOnly, { message: 'Date invalide (format YYYY-MM-DD)' })
      .optional(),
  })
  .strict();

function validationError(res, error) {
  return res.status(400).json({
    error: 'Données invalides',
    code: 'VALIDATION_ERROR',
    details: error.flatten().fieldErrors,
  });
}

/**
 * GET /api/patients/:id/doses?date=YYYY-MM-DD
 * Génère les doses du jour demandé (idempotent) puis les renvoie.
 */
const listPatientDoses = asyncHandler(async (req, res) => {
  const parsed = listQuerySchema.safeParse(req.query);
  if (!parsed.success) return validationError(res, parsed.error);

  const access = await resolvePatientAccess(req.user, req.params.id);

  const day = parsed.data.date ? parseDateOnly(parsed.data.date) : startOfDay(new Date());

  await ensureDosesForDate(access.patient._id, day);
  await markMissedBefore(access.patient._id, startOfDay(new Date()));

  const doses = await getDosesForDate(access.patient._id, day);

  res.json({
    date: formatDateOnly(day),
    doses,
    counts: countDoses(doses),
  });
});

/**
 * POST /api/doses/:id/confirm
 * Seul le patient concerné peut déclarer une prise.
 * - dans la fenêtre de confirmation  -> "confirmed"
 * - après la fenêtre -> "late"
 */
const confirmDose = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw httpError(400, 'Identifiant de dose invalide', 'INVALID_DOSE_ID');
  }

  const dose = await DoseLog.findById(req.params.id);
  if (!dose) {
    throw httpError(404, 'Dose introuvable', 'DOSE_NOT_FOUND');
  }

  const access = await resolvePatientAccess(req.user, dose.patient_id);
  if (!access.isSelf) {
    throw httpError(403, 'Seul le patient peut déclarer une prise', 'PATIENT_ONLY');
  }

  if (dose.status === 'confirmed' || dose.status === 'late') {
    const [existing] = await serializeDoses([dose]);
    return res.json({ dose: existing, already_confirmed: true });
  }

  const now = new Date();
  const windowMs = env.DOSE_CONFIRMATION_WINDOW_MINUTES * 60 * 1000;
  const onTime = now.getTime() <= dose.scheduled_at.getTime() + windowMs;

  dose.confirmed_at = now;
  dose.status = onTime ? 'confirmed' : 'late';
  await dose.save();

  const [serialized] = await serializeDoses([dose]);

  res.json({ dose: serialized });
});

module.exports = { listPatientDoses, confirmDose };
