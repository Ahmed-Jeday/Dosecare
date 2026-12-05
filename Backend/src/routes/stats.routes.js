// src/routes/stats.routes.js
const router = require('express').Router();
const { requireAuth } = require('../middlewares/auth');
const { getPatientStats } = require('../controllers/stats.controller');

router.get('/patients/:id/stats', requireAuth, getPatientStats);

module.exports = router;
