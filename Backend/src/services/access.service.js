// src/services/access.service.js
// Permissions basées sur les liens CareLink acceptés (et non uniquement sur le rôle).
const mongoose = require('mongoose');
const User = require('../models/User');
const CareLink = require('../models/CareLink');
const httpError = require('../utils/httpError');

/**
 * Vérifie qu'un utilisateur peut accéder aux données d'un patient.
 *
 * - Le patient lui-même : accès complet.
 * - Un surveillant avec un lien accepté : accès en lecture.
 * - Avec { manage: true } : seul un lien de type "gestion" est accepté.
 *
 * @returns {{ patient: object, link: object|null, isSelf: boolean, canManage: boolean }}
 */
async function resolvePatientAccess(user, patientId, { manage = false } = {}) {
  if (!mongoose.isValidObjectId(patientId)) {
    throw httpError(400, 'Identifiant patient invalide', 'INVALID_PATIENT_ID');
  }

  const patient = await User.findById(patientId);
  if (!patient || patient.role !== 'patient') {
    throw httpError(404, 'Patient introuvable', 'PATIENT_NOT_FOUND');
  }

  const isSelf = String(patient._id) === String(user._id);
  if (isSelf) {
    return { patient, link: null, isSelf: true, canManage: true };
  }

  const link = await CareLink.findOne({
    patient_id: patient._id,
    monitor_id: user._id,
    status: 'accepted',
  });

  if (!link) {
    throw httpError(403, 'Aucun lien accepté avec ce patient', 'FORBIDDEN');
  }

  if (manage && link.type !== 'gestion') {
    throw httpError(
      403,
      'Un lien de gestion accepté est requis pour cette action',
      'MANAGEMENT_REQUIRED'
    );
  }

  return {
    patient,
    link,
    isSelf: false,
    canManage: link.type === 'gestion',
  };
}

module.exports = { resolvePatientAccess };
