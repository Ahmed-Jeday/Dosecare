// src/utils/httpError.js
// Crée une erreur avec un statut HTTP et un code métier exploitables par le handler global.
module.exports = function httpError(status, message, code) {
  const err = new Error(message);
  err.status = status;
  if (code) err.code = code;
  return err;
};
