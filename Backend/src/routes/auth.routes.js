// src/routes/auth.routes.js
const router = require('express').Router();
const { optionalAuth, requireAuth } = require('../middlewares/auth');
const { register, login, me } = require('../controllers/auth.controller');

// Inscription locale (email + mot de passe) ou création de profil Supabase (JWT).
router.post('/auth/register', optionalAuth, register);

// Connexion locale : renvoie un JWT DoseCare.
router.post('/auth/login', login);

// Profil + liens de l'utilisateur connecté.
router.get('/me', requireAuth, me);

module.exports = router;
