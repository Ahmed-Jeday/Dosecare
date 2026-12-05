// src/middlewares/auth.js
// Vérifie les JWT et charge le profil MongoDB.
//
// Deux fournisseurs sont acceptés :
//   1. JWT émis par cette API (HS256, issuer "dosecare") — utilisé par POST /api/auth/login.
//   2. JWT émis par Supabase (ES256/JWKS ou HS256) — utilisé par le SDK Flutter/React.
const { jwtVerify, createRemoteJWKSet, decodeJwt } = require('jose');
const env = require('../config/env');
const User = require('../models/User');
const { ISSUER, AUDIENCE } = require('../utils/token');

const localSecret = new TextEncoder().encode(env.JWT_SECRET);
const supabaseSecret = env.SUPABASE_JWT_SECRET
  ? new TextEncoder().encode(env.SUPABASE_JWT_SECRET)
  : null;

// Projet Supabase récent : clés asymétriques exposées via JWKS.
let jwks = null;
if (!supabaseSecret && env.SUPABASE_URL) {
  try {
    jwks = createRemoteJWKSet(
      new URL(`${env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`)
    );
  } catch (err) {
    console.warn('⚠️  JWKS Supabase indisponible :', err.message);
  }
}

function authError(message, status = 401, code = 'UNAUTHORIZED') {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  return err;
}

function mapJwtError(err) {
  if (err && err.code === 'ERR_JWT_EXPIRED') {
    return authError('Token expiré', 401, 'TOKEN_EXPIRED');
  }
  return authError('Token invalide', 401, 'INVALID_TOKEN');
}

function getBearerToken(req) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return null;
  return token;
}

async function authenticateToken(token) {
  let claims;
  try {
    claims = decodeJwt(token);
  } catch {
    throw authError('Token invalide', 401, 'INVALID_TOKEN');
  }

  // Jeton émis par notre API.
  if (claims.iss === ISSUER) {
    try {
      const { payload } = await jwtVerify(token, localSecret, {
        issuer: ISSUER,
        audience: AUDIENCE,
      });
      return {
        provider: 'local',
        uid: payload.sub,
        email: payload.email,
        role: payload.role,
        payload,
      };
    } catch (err) {
      throw mapJwtError(err);
    }
  }

  // Jeton émis par Supabase.
  const key = supabaseSecret || jwks;
  if (!key) {
    throw authError(
      'Auth Supabase non configurée (SUPABASE_JWT_SECRET ou SUPABASE_URL manquant)',
      401,
      'SUPABASE_NOT_CONFIGURED'
    );
  }

  try {
    const { payload } = await jwtVerify(token, key, { audience: 'authenticated' });
    return {
      provider: 'supabase',
      uid: payload.sub,
      email: payload.email,
      role: payload.user_metadata?.role,
      payload,
    };
  } catch (err) {
    throw mapJwtError(err);
  }
}

/**
 * Vérifie le JWT et expose req.auth = { provider, uid, email, role }.
 * Ne charge pas le profil MongoDB (utile pour POST /api/auth/register).
 */
async function verifyJwt(req, res, next) {
  try {
    const token = getBearerToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Token manquant', code: 'TOKEN_MISSING' });
    }
    req.auth = await authenticateToken(token);
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Variante pour les routes mixtes : vérifie le JWT seulement s'il est présent.
 * Utilisée par POST /api/auth/register (inscription locale OU création de profil Supabase).
 */
async function optionalAuth(req, res, next) {
  const token = getBearerToken(req);
  if (!token) return next();

  try {
    req.auth = await authenticateToken(token);
    next();
  } catch (err) {
    next(err);
  }
}

/** Charge le document users correspondant dans req.user. */
async function loadUser(req, res, next) {
  try {
    const user =
      req.auth.provider === 'local'
        ? await User.findById(req.auth.uid)
        : await User.findOne({ supabase_uid: req.auth.uid });

    if (!user) {
      if (req.auth.provider === 'supabase') {
        return res.status(403).json({
          error: 'Profil introuvable : appeler POST /api/auth/register',
          code: 'PROFILE_NOT_FOUND',
        });
      }
      return res.status(401).json({ error: 'Compte introuvable', code: 'ACCOUNT_NOT_FOUND' });
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

const requireAuth = [verifyJwt, loadUser];

module.exports = {
  authenticateToken,
  getBearerToken,
  verifyJwt,
  optionalAuth,
  loadUser,
  requireAuth,
};
