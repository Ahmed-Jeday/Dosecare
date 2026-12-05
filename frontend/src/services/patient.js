import api from '../lib/api.js';

/*
 * Appels API utilisés par le tableau de bord patient.
 * Le client `api` ajoute automatiquement le JWT Supabase et normalise les
 * erreurs en `ApiError` ({ status, code, message, details }).
 */

/** Catalogue public des médicaments (GET /api/medicines). */
export function listMedicines(params = {}) {
  return api.get('/api/medicines', { params });
}

/** Médicaments d'un patient (GET /api/patients/:id/medications). */
export function listPatientMedications(patientId, params = {}) {
  return api.get(`/api/patients/${patientId}/medications`, { params });
}

/** Ajouter un médicament à un patient (POST /api/patients/:id/medications). */
export function addPatientMedication(patientId, payload) {
  return api.post(`/api/patients/${patientId}/medications`, payload);
}

/** Arrêter un médicament (PATCH /api/patients/:id/medications/:medicationId). */
export function stopPatientMedication(patientId, medicationId, endDate) {
  return api.patch(`/api/patients/${patientId}/medications/${medicationId}`, {
    action: 'stop',
    ...(endDate ? { end_date: endDate } : {}),
  });
}

/** Doses d'un patient pour une date (GET /api/patients/:id/doses). */
export function listPatientDoses(patientId, date) {
  return api.get(`/api/patients/${patientId}/doses`, {
    params: date ? { date } : undefined,
  });
}

/** Déclarer une prise (POST /api/doses/:id/confirm). */
export function confirmDose(doseId) {
  return api.post(`/api/doses/${doseId}/confirm`);
}

/** Statistiques d'observance (GET /api/patients/:id/stats). */
export function getPatientStats(patientId, params = {}) {
  return api.get(`/api/patients/${patientId}/stats`, { params });
}

/** Liens de soin de l'utilisateur connecté (GET /api/links). */
export function listLinks(params = {}) {
  return api.get('/api/links', { params });
}

/** Créer une invitation (POST /api/links). */
export function createLink(payload) {
  return api.post('/api/links', payload);
}

/** Accepter / refuser / révoquer un lien (PATCH /api/links/:id). */
export function updateLink(linkId, action) {
  return api.patch(`/api/links/${linkId}`, { action });
}
