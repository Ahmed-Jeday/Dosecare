// src/controllers/link.controller.js
// Module Care Links : invitations, acceptation, refus, révocation.
const { z } = require('zod');
const mongoose = require('mongoose');
const CareLink = require('../models/CareLink');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const { userRef } = require('../utils/serializers');

const emailField = z
  .string()
  .trim()
  .email('Adresse e-mail invalide')
  .transform((value) => value.toLowerCase());

const createLinkSchema = z
  .object({
    email: emailField,
    side: z.enum(['monitor', 'patient'], {
      message: 'side doit être "monitor" ou "patient"',
    }),
    type: z.enum(['surveillance', 'gestion']).optional(),
  })
  .strict();

const updateLinkSchema = z
  .object({
    action: z.enum(['accept', 'refuse', 'revoke'], {
      message: 'action doit être "accept", "refuse" ou "revoke"',
    }),
  })
  .strict();

const listQuerySchema = z
  .object({
    status: z.enum(['pending', 'accepted', 'refused', 'revoked']).optional(),
  })
  .strict();

function validationError(res, error) {
  return res.status(400).json({
    error: 'Données invalides',
    code: 'VALIDATION_ERROR',
    details: error.flatten().fieldErrors,
  });
}

function populateLink(query) {
  return query
    .populate('patient_id', 'full_name email role')
    .populate('monitor_id', 'full_name email role')
    .populate('invited_by', 'full_name email role');
}

function idOf(value) {
  return value && value._id ? String(value._id) : String(value);
}

function serializeLink(link, currentUserId) {
  return {
    id: String(link._id),
    type: link.type,
    status: link.status,
    side: idOf(link.patient_id) === String(currentUserId) ? 'patient' : 'monitor',
    direction: idOf(link.invited_by) === String(currentUserId) ? 'out' : 'in',
    patient: userRef(link.patient_id),
    monitor: userRef(link.monitor_id),
    invited_by: userRef(link.invited_by),
    created_at: link.created_at ?? link.createdAt ?? null,
    updated_at: link.updated_at ?? link.updatedAt ?? null,
  };
}

/**
 * POST /api/links
 * body: { email, side: "monitor"|"patient", type?: "surveillance"|"gestion" }
 *
 * - side=monitor : l'expéditeur suit le patient ciblé.
 * - side=patient : l'expéditeur (patient) invite un surveillant.
 * - Seul un médecin choisit le type ; pour tout autre compte, "surveillance" est imposé.
 */
const createLink = asyncHandler(async (req, res) => {
  const parsed = createLinkSchema.safeParse(req.body);
  if (!parsed.success) return validationError(res, parsed.error);

  const { email, side } = parsed.data;

  const recipient = await User.findOne({ email });
  if (!recipient) {
    throw httpError(404, 'Aucun utilisateur avec cette adresse e-mail', 'USER_NOT_FOUND');
  }

  if (String(recipient._id) === String(req.user._id)) {
    throw httpError(400, 'Vous ne pouvez pas vous inviter vous-même', 'CANNOT_INVITE_SELF');
  }

  let patient;
  let monitor;

  if (side === 'monitor') {
    patient = recipient;
    monitor = req.user;
  } else {
    if (req.user.role !== 'patient') {
      throw httpError(
        400,
        'Seul un compte patient peut inviter quelqu’un à le suivre',
        'INVALID_SIDE'
      );
    }
    patient = req.user;
    monitor = recipient;
  }

  // Le lien doit toujours pointer vers un compte patient.
  if (patient.role !== 'patient') {
    throw httpError(
      400,
      'Le patient ciblé doit avoir le rôle "patient"',
      'INVALID_PARTICIPANTS'
    );
  }

  let type;
  if (req.user.role === 'doctor') {
    if (!parsed.data.type) {
      throw httpError(400, 'Le type de lien est requis pour un médecin', 'TYPE_REQUIRED');
    }
    type = parsed.data.type;
  } else {
    // Un compte non-médecin ne peut jamais créer un lien de gestion.
    type = 'surveillance';
  }

  const existing = await CareLink.findOne({
    patient_id: patient._id,
    monitor_id: monitor._id,
    status: { $in: ['pending', 'accepted'] },
  });

  if (existing) {
    const pending = existing.status === 'pending';
    throw httpError(
      409,
      pending ? 'Une invitation est déjà en attente' : 'Un lien actif existe déjà',
      pending ? 'LINK_ALREADY_PENDING' : 'LINK_ALREADY_ACCEPTED'
    );
  }

  let link;
  try {
    link = await CareLink.create({
      patient_id: patient._id,
      monitor_id: monitor._id,
      type,
      status: 'pending',
      invited_by: req.user._id,
    });
  } catch (err) {
    if (err && err.code === 11000) {
      throw httpError(409, 'Une invitation est déjà en attente', 'LINK_ALREADY_PENDING');
    }
    throw err;
  }

  const populated = await populateLink(CareLink.findById(link._id)).lean();

  res.status(201).json({ link: serializeLink(populated, req.user._id) });
});

/** GET /api/links?status=pending|accepted|refused|revoked */
const listLinks = asyncHandler(async (req, res) => {
  const parsed = listQuerySchema.safeParse(req.query);
  if (!parsed.success) return validationError(res, parsed.error);

  const filter = {
    $or: [{ patient_id: req.user._id }, { monitor_id: req.user._id }],
  };
  if (parsed.data.status) filter.status = parsed.data.status;

  const links = await populateLink(CareLink.find(filter).sort({ created_at: -1 })).lean();

  res.json({
    links: links.map((link) => serializeLink(link, req.user._id)),
    total: links.length,
  });
});

/**
 * PATCH /api/links/:id
 * body: { action: "accept" | "refuse" | "revoke" }
 *
 * - accept / refuse : uniquement le destinataire de l'invitation.
 * - revoke : le patient ou le surveillant, sur un lien accepté.
 * Le schéma strict interdit toute modification du type (ex. gestion -> surveillance).
 */
const updateLink = asyncHandler(async (req, res) => {
  const parsed = updateLinkSchema.safeParse(req.body);
  if (!parsed.success) return validationError(res, parsed.error);

  if (!mongoose.isValidObjectId(req.params.id)) {
    throw httpError(400, 'Identifiant de lien invalide', 'INVALID_LINK_ID');
  }

  const link = await CareLink.findById(req.params.id);
  if (!link) {
    throw httpError(404, 'Lien introuvable', 'LINK_NOT_FOUND');
  }

  const userId = String(req.user._id);
  const isPatient = String(link.patient_id) === userId;
  const isMonitor = String(link.monitor_id) === userId;

  if (!isPatient && !isMonitor) {
    throw httpError(403, 'Vous n’êtes pas concerné par ce lien', 'FORBIDDEN');
  }

  const { action } = parsed.data;

  // Destinataire = l'autre participant que celui qui a envoyé l'invitation.
  const recipientId =
    String(link.invited_by) === String(link.patient_id)
      ? String(link.monitor_id)
      : String(link.patient_id);

  if (action === 'accept' || action === 'refuse') {
    if (userId !== recipientId) {
      throw httpError(403, 'Seul le destinataire peut répondre à cette invitation', 'NOT_INVITEE');
    }
    if (link.status !== 'pending') {
      throw httpError(
        409,
        'Cette invitation n’est plus en attente',
        'LINK_NOT_PENDING'
      );
    }
    link.status = action === 'accept' ? 'accepted' : 'refused';
  }

  if (action === 'revoke') {
    if (link.status !== 'accepted') {
      throw httpError(
        409,
        'Seul un lien accepté peut être révoqué',
        'LINK_NOT_ACCEPTED'
      );
    }
    link.status = 'revoked';
  }

  try {
    await link.save();
  } catch (err) {
    if (err && err.code === 11000) {
      throw httpError(409, 'Un lien actif existe déjà pour cette relation', 'LINK_ALREADY_ACCEPTED');
    }
    throw err;
  }

  const populated = await populateLink(CareLink.findById(link._id)).lean();

  res.json({ link: serializeLink(populated, req.user._id) });
});

module.exports = { createLink, listLinks, updateLink };
