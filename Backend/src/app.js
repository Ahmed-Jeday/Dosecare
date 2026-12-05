// src/app.js
const env = require('./config/env');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');

const app = express();

// Sécurité + parsing
app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGIN
      ? env.CORS_ORIGIN.split(',').map((origin) => origin.trim())
      : true,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

// Routes
app.use('/api', require('./routes/auth.routes'));
app.use('/api', require('./routes/medicine.routes'));
app.use('/api', require('./routes/link.routes'));
app.use('/api', require('./routes/medication.routes'));
app.use('/api', require('./routes/dose.routes'));
app.use('/api', require('./routes/stats.routes'));

// Santé (pratique pour tester la connexion)
app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'dosecare-api', timestamp: new Date().toISOString() });
});

// 404
app.use((req, res) => {
  res.status(404).json({ error: 'Route introuvable', code: 'NOT_FOUND' });
});

// Gestionnaire d’erreurs global (doit être en dernier, 4 arguments)
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON invalide', code: 'INVALID_JSON' });
  }

  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(err);

  const message =
    status >= 500 && env.NODE_ENV === 'production'
      ? 'Erreur interne du serveur'
      : err.message || 'Erreur interne du serveur';

  res.status(status).json({
    error: message,
    ...(err.code ? { code: err.code } : {}),
  });
});

module.exports = app;
