// src/controllers/stats.controller.js
// Module Statistics : observance quotidienne sur une période.
const { z } = require('zod');
const DoseLog = require('../models/DoseLog');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const { resolvePatientAccess } = require('../services/access.service');
const { ensureDosesForRange, markMissedBefore } = require('../services/dose.service');
const {
  addDays,
  countDays,
  endOfDay,
  formatDateOnly,
  isValidDateOnly,
  parseDateOnly,
  startOfDay,
} = require('../utils/date');

const MAX_RANGE_DAYS = 92;

const statsQuerySchema = z
  .object({
    period: z.enum(['week', 'month']).optional(),
    from: z
      .string()
      .refine(isValidDateOnly, { message: 'Date invalide (format YYYY-MM-DD)' })
      .optional(),
    to: z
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
 * GET /api/patients/:id/stats?period=week|month
 * GET /api/patients/:id/stats?from=YYYY-MM-DD&to=YYYY-MM-DD
 *
 * L'observance est calculée sur les doses dont l'issue est connue
 * (confirmées + en retard + manquées), les doses encore en attente étant exclues.
 */
const getPatientStats = asyncHandler(async (req, res) => {
  const parsed = statsQuerySchema.safeParse(req.query);
  if (!parsed.success) return validationError(res, parsed.error);

  const access = await resolvePatientAccess(req.user, req.params.id);

  const { from: fromRaw, to: toRaw, period } = parsed.data;

  if (Boolean(fromRaw) !== Boolean(toRaw)) {
    throw httpError(400, 'from et to doivent être fournis ensemble', 'INVALID_DATE_RANGE');
  }

  let from;
  let to;

  if (fromRaw && toRaw) {
    from = parseDateOnly(fromRaw);
    to = parseDateOnly(toRaw);
    if (from > to) {
      throw httpError(400, 'La date de début doit précéder la date de fin', 'INVALID_DATE_RANGE');
    }
  } else {
    const days = period === 'month' ? 30 : 7;
    to = startOfDay(new Date());
    from = addDays(to, -(days - 1));
  }

  if (countDays(from, to) + 1 > MAX_RANGE_DAYS) {
    throw httpError(
      400,
      `La période ne peut pas dépasser ${MAX_RANGE_DAYS} jours`,
      'RANGE_TOO_LARGE'
    );
  }

  await ensureDosesForRange(access.patient._id, from, to);
  await markMissedBefore(access.patient._id, startOfDay(new Date()));

  const doses = await DoseLog.find({
    patient_id: access.patient._id,
    scheduled_at: { $gte: startOfDay(from), $lte: endOfDay(to) },
  }).lean();

  const days = [];
  const byDate = new Map();

  for (let day = startOfDay(from); day <= to; day = addDays(day, 1)) {
    const key = formatDateOnly(day);
    const bucket = {
      date: key,
      confirmed: 0,
      late: 0,
      missed: 0,
      pending: 0,
      total: 0,
    };
    days.push(bucket);
    byDate.set(key, bucket);
  }

  for (const dose of doses) {
    const bucket = byDate.get(formatDateOnly(dose.scheduled_at));
    if (!bucket) continue;
    if (bucket[dose.status] !== undefined) bucket[dose.status] += 1;
    bucket.total += 1;
  }

  const totals = { confirmed: 0, late: 0, missed: 0, pending: 0, total: 0 };
  for (const bucket of days) {
    totals.confirmed += bucket.confirmed;
    totals.late += bucket.late;
    totals.missed += bucket.missed;
    totals.pending += bucket.pending;
    totals.total += bucket.total;
  }

  const settled = totals.confirmed + totals.late + totals.missed;
  totals.adherence = settled
    ? Math.round(((totals.confirmed + totals.late) / settled) * 100)
    : 0;

  res.json({
    patient_id: String(access.patient._id),
    from: formatDateOnly(from),
    to: formatDateOnly(to),
    days,
    totals,
  });
});

module.exports = { getPatientStats };
