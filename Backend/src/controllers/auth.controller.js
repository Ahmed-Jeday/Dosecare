// src/controllers/auth.controller.js
const { z } = require('zod');
const User = require('../models/User');
const CareLink = require('../models/CareLink');
const { hashPassword, verifyPassword } = require('../utils/password');
const { signAccessToken, expiresInSeconds } = require('../utils/token');

const emailField = z
  .string()
  .trim()
  .email('Adresse e-mail invalide')
  .transform((value) => value.toLowerCase());

const roleField = z.enum(['doctor', 'patient'], {
  message: 'role doit être "doctor" ou "patient"',
});

const ageField = z
  .union([z.null(), z.coerce.number().int().min(0).max(130)])
  .optional();

const signupSchema = z.object({
  full_name: z.string().trim().min(2, 'Nom trop court').max(100),
  email: emailField,
  password: z.string().min(8, '8 caractères minimum').max(128),
  role: roleField,
  age: ageField,
});

const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Mot de passe requis'),
});

// Flux « SDK Supabase » : le client s'inscrit chez Supabase puis envoie son JWT.
const profileSchema = z.object({
  full_name: z.string().trim().min(2).max(100),
  role: roleField,
  age: ageField,
});

function validationError(res, error) {
  return res.status(400).json({
    error: 'Données invalides',
    code: 'VALIDATION_ERROR',
    details: error.flatten().fieldErrors,
  });
}

function publicUser(user) {
  const raw = typeof user.toObject === 'function' ? user.toObject() : { ...user };
  delete raw.password_hash;
  delete raw.__v;
  if (raw._id) {
    raw.id = String(raw._id);
    delete raw._id;
  }
  return raw;
}

/**
 * POST /api/auth/register
 *
 * Deux modes :
 *  A. Inscription locale (aucun JWT) : { full_name, email, password, role, age? }
 *  B. Création du profil MongoDB d'un utilisateur Supabase (JWT Supabase) :
 *     Authorization: Bearer <jwt supabase> + { full_name, role, age? }
 */
async function register(req, res, next) {
  try {
    // --- Mode B : l'utilisateur est déjà authentifié (Supabase ou API) ---
    if (req.auth) {
      const parsed = profileSchema.safeParse(req.body);
      if (!parsed.success) return validationError(res, parsed.error);

      if (req.auth.provider === 'local') {
        return res.status(409).json({
          error: 'Profil déjà créé',
          code: 'PROFILE_EXISTS',
        });
      }

      if (!req.auth.email) {
        return res.status(400).json({
          error: 'Le JWT Supabase ne contient pas d’adresse e-mail',
          code: 'EMAIL_MISSING',
        });
      }

      const email = req.auth.email.toLowerCase();
      const existing = await User.findOne({
        $or: [{ supabase_uid: req.auth.uid }, { email }],
      });
      if (existing) {
        return res.status(409).json({
          error: 'Profil déjà créé pour ce compte',
          code: 'PROFILE_EXISTS',
        });
      }

      const user = await User.create({
        supabase_uid: req.auth.uid,
        email,
        full_name: parsed.data.full_name,
        role: parsed.data.role,
        age: parsed.data.age ?? null,
        auth_provider: 'supabase',
      });

      return res.status(201).json({ user: publicUser(user) });
    }

    // --- Mode A : inscription locale (e-mail + mot de passe) ---
    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) return validationError(res, parsed.error);

    const { full_name, email, password, role, age } = parsed.data;

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({
        error: 'Un compte existe déjà avec cette adresse e-mail',
        code: 'EMAIL_ALREADY_USED',
      });
    }

    const password_hash = await hashPassword(password);

    const user = await User.create({
      email,
      full_name,
      role,
      age: age ?? null,
      password_hash,
      auth_provider: 'local',
    });

    const token = await signAccessToken(user);

    return res.status(201).json({
      user: publicUser(user),
      token,
      token_type: 'Bearer',
      expires_in: expiresInSeconds(),
    });
  } catch (err) {
    if (err && err.code === 11000) {
      if (req.auth?.provider === 'supabase') {
        try {
          const existing = await User.findOne({ supabase_uid: req.auth.uid });
          if (existing) {
            return res.status(409).json({
              error: 'Profil déjà créé pour ce compte',
              code: 'PROFILE_EXISTS',
            });
          }
        } catch (lookupError) {
          return next(lookupError);
        }
      }
      return res.status(409).json({
        error: 'Un compte existe déjà avec cette adresse e-mail',
        code: 'EMAIL_ALREADY_USED',
      });
    }
    next(err);
  }
}

/** POST /api/auth/login  { email, password } */
async function login(req, res, next) {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) return validationError(res, parsed.error);

    const { email, password } = parsed.data;

    const user = await User.findOne({ email }).select('+password_hash');
    if (!user || !user.password_hash) {
      return res.status(401).json({
        error: 'E-mail ou mot de passe incorrect',
        code: 'INVALID_CREDENTIALS',
      });
    }

    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({
        error: 'E-mail ou mot de passe incorrect',
        code: 'INVALID_CREDENTIALS',
      });
    }

    const token = await signAccessToken(user);

    return res.json({
      user: publicUser(user),
      token,
      token_type: 'Bearer',
      expires_in: expiresInSeconds(),
    });
  } catch (err) {
    next(err);
  }
}

/** GET /api/me  (profil + liens en attente ou actifs) */
async function me(req, res, next) {
  try {
    const links = await CareLink.find({
      status: { $in: ['pending', 'accepted'] },
      $or: [{ patient_id: req.user._id }, { monitor_id: req.user._id }],
    })
      .populate('patient_id', 'full_name email role')
      .populate('monitor_id', 'full_name email role')
      .lean();

    res.json({ user: publicUser(req.user), links });
  } catch (err) {
    next(err);
  }
}

module.exports = { register, login, me };
