// src/routes/medicine.routes.js
const router = require('express').Router();
const { listMedicines, getMedicine } = require('../controllers/medicine.controller');

// Catalogue de référence (lecture seule, public).
router.get('/medicines', listMedicines);
router.get('/medicines/:id', getMedicine);

module.exports = router;
