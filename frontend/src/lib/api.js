import axios from 'axios';
import { supabase } from './supabase.js';

export class ApiError extends Error {
  constructor({ status, code, message, details }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function normalizeError(error) {
  const response = error.response;
  const data = response?.data;

  return new ApiError({
    status: response?.status ?? 0,
    code: data?.code || (response ? 'API_ERROR' : 'NETWORK_ERROR'),
    message: data?.error || data?.message || error.message || 'Erreur réseau.',
    details: data?.details,
  });
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
});

api.interceptors.request.use(async (config) => {
  if (!supabase) return config;

  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  if (data.session?.access_token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${data.session.access_token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    const config = error.config;
    if (error.response?.status !== 401 || !config || config._retry || !supabase) {
      return Promise.reject(normalizeError(error));
    }

    config._retry = true;
    let refreshedSession = null;
    let refreshError = null;
    try {
      const { data, error } = await supabase.auth.refreshSession();
      refreshedSession = data.session;
      refreshError = error;
    } catch (error) {
      refreshError = error;
    }

    if (refreshError || !refreshedSession) {
      let signOutError;
      try {
        ({ error: signOutError } = await supabase.auth.signOut());
      } catch (error) {
        signOutError = error;
      }

      if (signOutError) {
        return Promise.reject(
          new ApiError({
            status: 401,
            code: 'SIGN_OUT_FAILED',
            message: signOutError.message,
          })
        );
      }
      return Promise.reject(
        new ApiError({
          status: 401,
          code: 'TOKEN_REFRESH_FAILED',
          message: refreshError?.message || 'La session a expiré. Veuillez vous reconnecter.',
        })
      );
    }

    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${refreshedSession.access_token}`;
    return api.request(config);
  }
);

export default api;
