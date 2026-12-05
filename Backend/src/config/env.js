// src/config/env.js
// Charge et valide les variables d'environnement une seule fois.
require('dotenv').config();

const { z } = require('zod');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

  PORT: z.coerce.number().int().positive().default(3000),

  // MongoDB
  MONGO_URI: z.string().min(1, 'MONGO_URI manquant'),

  // Auth locale (e-mail + mot de passe, JWT signé par l'API)
  JWT_SECRET: z.string().min(32, 'JWT_SECRET doit contenir au moins 32 caractères'),
  JWT_EXPIRES_IN: z.string().default('7d'),

  // Supabase (optionnel) : permet de continuer à accepter les JWT émis par le SDK Supabase.
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_ANON_KEY: z.string().optional(),
  VITE_SUPABASE_PUBLISHABLE_KEY: z.string().optional(),
  SUPABASE_JWT_SECRET: z.string().min(1).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),

  // Divers
  CORS_ORIGIN: z.string().optional(),
  DOSE_CONFIRMATION_WINDOW_MINUTES: z.coerce.number().int().positive().default(60),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Variables d’environnement invalides :');
  console.error(JSON.stringify(parsed.error.flatten().fieldErrors, null, 2));
  process.exit(1);
}

const env = {
  ...parsed.data,
  // Le .env du projet utilise le préfixe VITE_ (partagé avec le frontend).
  SUPABASE_ANON_KEY:
    parsed.data.SUPABASE_ANON_KEY || parsed.data.VITE_SUPABASE_PUBLISHABLE_KEY || null,
  SUPABASE_URL: parsed.data.SUPABASE_URL ? parsed.data.SUPABASE_URL.replace(/\/+$/, '') : null,
  CORS_ORIGIN: parsed.data.CORS_ORIGIN || null,
};

module.exports = env;
