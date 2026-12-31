/**
 * @file /public/js/models/auth.model.js
 * @description Modelo de autenticación. Estado currentUser en memoria,
 * llamadas HTTP vía api.js. Sin DOM, sin window, sin fetch.
 *
 * El singleton se inicializa con bootstrap() al arrancar la app (llama a
 * GET /api/auth/me y cachea el resultado). El guard del router usa
 * isAuthenticated() que lee el estado cacheado.
 */

import api from '../core/api.js';

let currentUser = null;
let bootstrapped = false;

/**
 * Verifica la sesión actual llamando a GET /api/auth/me.
 * Se llama UNA VEZ al arrancar la app. Después, el estado está en memoria.
 * @returns {Promise<{ id: number, email: string, nombre: string, rol: string } | null>}
 */
const bootstrap = async () => {
  try {
    const result = await api.get('/api/auth/me');
    currentUser = result?.user ?? null;
  } catch (err) {
    if (err?.code === 'UNAUTHENTICATED') {
      currentUser = null;
    } else {
      console.warn('[auth.model] bootstrap error:', err?.message);
      currentUser = null;
    }
  }
  bootstrapped = true;
  return currentUser;
};

/**
 * Login con email + password. Llama a POST /api/auth/login.
 * El backend setea la cookie sid (HttpOnly) y devuelve { user }.
 * @param {string} email
 * @param {string} password
 * @returns {Promise<{ id: number, email: string, nombre: string, rol: string }>}
 */
const login = async (email, password) => {
  const result = await api.post('/api/auth/login', { email, password });
  currentUser = result?.user ?? null;
  bootstrapped = true;
  return currentUser;
};

/**
 * Logout. Llama a POST /api/auth/logout (204).
 * Limpia el estado en memoria incluso si el backend falla.
 */
const logout = async () => {
  try {
    await api.post('/api/auth/logout');
  } finally {
    currentUser = null;
  }
};

/**
 * Solicita reset de contraseña. POST /api/auth/forgot-password.
 * Backend responde 200 siempre (anti-enumeración).
 * @param {string} email
 * @returns {Promise<{ message: string }>}
 */
const forgotPassword = async (email) => {
  return api.post('/api/auth/forgot-password', { email });
};

/**
 * Aplica nueva contraseña con token. POST /api/auth/reset-password.
 * @param {string} token
 * @param {string} newPassword
 * @returns {Promise<{ message: string }>}
 */
const resetPassword = async (token, newPassword) => {
  return api.post('/api/auth/reset-password', {
    token,
    new_password: newPassword,
  });
};

/**
 * Cambia contraseña del usuario logueado. POST /api/auth/change-password.
 * @param {string} currentPassword
 * @param {string} newPassword
 * @returns {Promise<{ message: string }>}
 */
const changePassword = async (currentPassword, newPassword) => {
  return api.post('/api/auth/change-password', {
    current_password: currentPassword,
    new_password: newPassword,
  });
};

/** Devuelve el usuario actual (o null). Síncrono. */
const getCurrentUser = () => currentUser;

/** ¿Hay sesión activa? Síncrono — lee el estado cacheado. */
const isAuthenticated = () => currentUser !== null;

/** ¿Ya se llamó a bootstrap()? Útil para debugging. */
const isBootstrapped = () => bootstrapped;

export const authModel = {
  bootstrap,
  login,
  logout,
  forgotPassword,
  resetPassword,
  changePassword,
  getCurrentUser,
  isAuthenticated,
  isBootstrapped,
};

export default authModel;
