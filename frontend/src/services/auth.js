import { supabase, isSupabaseConfigured } from '../lib/supabase.js';
import api, { ApiError } from '../lib/api.js';

const NOT_CONFIGURED =
  'Supabase n’est pas configuré. Ajoutez VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY dans le .env racine.';

function requireClient() {
  if (!isSupabaseConfigured || !supabase) throw new Error(NOT_CONFIGURED);
  return supabase;
}

/**
 * Inscription Supabase.
 * Les métadonnées `full_name` et `role` sont stockées dans le JWT
 * et pourront être lues par le backend (POST /api/auth/register).
 */
export async function signUp({ name, email, password, role }) {
  const client = requireClient();
  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: name, role },
      emailRedirectTo: `${window.location.origin}/login`,
    },
  });
  if (error) throw error;

  const session = data.session ?? null;
  const user = session ? await syncProfile(session) : null;
  return {
    session,
    user,
    requiresEmailConfirmation: !session,
  };
}

/** Connexion e-mail / mot de passe. */
export async function signIn({ email, password }) {
  const client = requireClient();
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;

  const user = await syncProfile(data.session);
  return { session: data.session, user };
}

const profileSyncs = new Map();

async function loadOrCreateProfile(session) {
  try {
    const { user } = await api.get('/api/me');
    return user;
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 403 || error.code !== 'PROFILE_NOT_FOUND') {
      throw error;
    }
  }

  const metadata = session.user.user_metadata || {};
  const full_name = metadata.full_name?.trim() || session.user.email;
  const role = metadata.role || 'patient';

  try {
    await api.post('/api/auth/register', { full_name, role });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 409 || error.code !== 'PROFILE_EXISTS') {
      throw error;
    }
  }

  const { user } = await api.get('/api/me');
  return user;
}

/** Synchronise le profil MongoDB, en dédupliquant les appels concurrents par session. */
export function syncProfile(session) {
  if (!session?.user?.id) throw new Error('Session Supabase invalide.');

  const userId = session.user.id;
  const pending = profileSyncs.get(userId);
  if (pending) return pending;

  const request = loadOrCreateProfile(session)
    .then((user) => ({
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
      age: user.age ?? null,
      auth_provider: user.auth_provider,
    }))
    .finally(() => {
      if (profileSyncs.get(userId) === request) profileSyncs.delete(userId);
    });

  profileSyncs.set(userId, request);
  return request;
}

/** Déconnexion de la session courante. */
export async function signOut() {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

/** Session courante (ou null). */
export async function getSession() {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
}

/** Jeton d’accès à envoyer en `Authorization: Bearer <token>` au backend. */
export async function getAccessToken() {
  const session = await getSession();
  return session?.access_token ?? null;
}

/** Abonnement aux changements de session. Retourne une fonction de désabonnement. */
export function onAuthStateChange(callback) {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((event, session) => callback(event, session));
  return () => data.subscription.unsubscribe();
}
