// src/routes/dose.routes.js
const router = require('express').Router();
const { requireAuth } = require('../middlewares/auth');
const { confirmDose, listPatientDoses } = require('../controllers/dose.controller');

router.get('/patients/:id/doses', requireAuth, listPatientDoses);
router.post('/doses/:id/confirm', requireAuth, confirmDose);

module.exports = router;
