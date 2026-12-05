// src/controllers/medicine.controller.js
// Catalogue de référence des médicaments.
// Utilisé par le scan QR : dosecare://med/MED-001 -> GET /api/medicines/MED-001
const { z } = require('zod');
const Medicine = require('../models/Medicine');
const asyncHandler = require('../utils/asyncHandler');

const listQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
});

// Identifiant au format "MED-001" (on tolère la minuscule et l'URL complète du QR).
const medicineIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(2048)
  .transform((value) => value.split('/').pop().trim().toUpperCase())
  .refine((value) => /^[A-Z0-9][A-Z0-9_-]{1,31}$/.test(value), {
    message: 'Identifiant de médicament invalide (ex. MED-001)',
  });

function validationError(res, error) {
  return res.status(400).json({
    error: 'Données invalides',
    code: 'VALIDATION_ERROR',
    details: error.flatten().fieldErrors,
  });
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Forme publique (l'_id MongoDB est l'identifiant lisible MED-xxx). */
function publicMedicine(medicine) {
  return {
    id: medicine._id,
    name: medicine.name,
    dosage: medicine.dosage,
    form: medicine.form,
    doses_per_day: medicine.doses_per_day,
    default_times: medicine.default_times,
    qr_payload: medicine.qr_payload,
  };
}

/**
 * GET /api/medicines
 * Catalogue complet. Filtre optionnel : ?search=para
 */
const listMedicines = asyncHandler(async (req, res) => {
  const parsed = listQuerySchema.safeParse(req.query);
  if (!parsed.success) return validationError(res, parsed.error);

  const filter = {};
  if (parsed.data.search) {
    filter.name = { $regex: escapeRegex(parsed.data.search), $options: 'i' };
  }

  const medicines = await Medicine.find(filter).sort({ _id: 1 }).lean();

  res.json({
    medicines: medicines.map(publicMedicine),
    total: medicines.length,
  });
});

/**
 * GET /api/medicines/:id
 * Détail d'un médicament. Accepte MED-001 ou med-001.
 * (Le QR complet encodé — dosecare%3A%2F%2Fmed%2FMED-001 — est aussi toléré.)
 */
const getMedicine = asyncHandler(async (req, res) => {
  const parsed = medicineIdSchema.safeParse(req.params.id);
  if (!parsed.success) return validationError(res, parsed.error);

  const medicine = await Medicine.findById(parsed.data).lean();
  if (!medicine) {
    return res.status(404).json({
      error: 'Médicament introuvable',
      code: 'MEDICINE_NOT_FOUND',
    });
  }

  res.json({ medicine: publicMedicine(medicine) });
});

module.exports = { listMedicines, getMedicine };
