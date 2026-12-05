// Signature / vérification des JWT émis par l'API DoseCare (HS256).
const { SignJWT } = require('jose');
const env = require('../config/env');

const ISSUER = 'dosecare';
const AUDIENCE = 'dosecare-api';
const secret = new TextEncoder().encode(env.JWT_SECRET);

async function signAccessToken(user) {
  return new SignJWT({ email: user.email, role: user.role })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(String(user._id))
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(env.JWT_EXPIRES_IN)
    .sign(secret);
}

// Convertit "7d", "12h", "30m", "45s" ou "3600" en secondes.
function expiresInSeconds(value = env.JWT_EXPIRES_IN) {
  if (/^\d+$/.test(value)) return Number(value);

  const match = /^(\d+)([smhd])$/.exec(value);
  if (!match) return 7 * 24 * 60 * 60;

  const amount = Number(match[1]);
  const unit = { s: 1, m: 60, h: 60 * 60, d: 24 * 60 * 60 }[match[2]];
  return amount * unit;
}

module.exports = { signAccessToken, expiresInSeconds, ISSUER, AUDIENCE };
