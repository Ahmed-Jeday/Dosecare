// src/routes/link.routes.js
const router = require('express').Router();
const { requireAuth } = require('../middlewares/auth');
const { createLink, listLinks, updateLink } = require('../controllers/link.controller');

router.post('/links', requireAuth, createLink);
router.get('/links', requireAuth, listLinks);
router.patch('/links/:id', requireAuth, updateLink);

module.exports = router;
