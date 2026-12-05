// src/routes/medication.routes.js
const router = require('express').Router();
const { requireAuth } = require('../middlewares/auth');
const {
  addPatientMedication,
  listPatientMedications,
  stopPatientMedication,
} = require('../controllers/medication.controller');

router.get('/patients/:id/medications', requireAuth, listPatientMedications);
router.post('/patients/:id/medications', requireAuth, addPatientMedication);
router.patch(
  '/patients/:id/medications/:medicationId',
  requireAuth,
  stopPatientMedication
);

module.exports = router;
