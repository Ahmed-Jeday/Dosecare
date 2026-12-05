// Hachage des mots de passe avec scrypt (module natif Node, aucune dépendance).
const { randomBytes, scrypt: scryptCallback, timingSafeEqual } = require('crypto');
const { promisify } = require('util');

const scrypt = promisify(scryptCallback);
const KEY_LENGTH = 64;
const SCRYPT_PREFIX = 'scrypt';

async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const derived = await scrypt(password, salt, KEY_LENGTH);
  return `${SCRYPT_PREFIX}$${salt}$${derived.toString('hex')}`;
}

async function verifyPassword(password, storedHash) {
  if (typeof storedHash !== 'string') return false;

  const [scheme, salt, hash] = storedHash.split('$');
  if (scheme !== SCRYPT_PREFIX || !salt || !hash) return false;

  const expected = Buffer.from(hash, 'hex');
  const derived = await scrypt(password, salt, KEY_LENGTH);
  if (expected.length !== derived.length) return false;

  return timingSafeEqual(expected, derived);
}

module.exports = { hashPassword, verifyPassword };
