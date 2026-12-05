// src/utils/serializers.js
// Petites projections publiques partagées entre contrôleurs.

/** Référence utilisateur renvoyée dans les réponses (jamais de password_hash). */
function userRef(user) {
  if (!user) return null;
  if (!user._id) return user;
  return {
    id: String(user._id),
    full_name: user.full_name,
    email: user.email,
    role: user.role,
  };
}

module.exports = { userRef };
