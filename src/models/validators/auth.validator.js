/**
 * @file /src/models/validators/auth.validator.js
 * @description Validadores de payloads de auth. No lanzan excepciones; devuelven
 * listas de errores por campo para que los services decidan cómo traducirlas.
 */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const pushError = (errors, field, message) => {
  errors.push({ field, message });
};

export const validateLoginPayload = (body) => {
  const errors = [];
  const { email, password } = body || {};

  if (typeof email !== 'string' || email.trim() === '') {
    pushError(errors, 'email', 'El email es obligatorio');
  } else if (!EMAIL_REGEX.test(email.trim())) {
    pushError(errors, 'email', 'Formato de email inválido');
  }
  if (typeof password !== 'string' || password.length === 0) {
    pushError(errors, 'password', 'La contraseña es obligatoria');
  }
  return { valid: errors.length === 0, errors };
};

export const validateForgotPayload = (body) => {
  const errors = [];
  const { email } = body || {};
  if (typeof email !== 'string' || email.trim() === '') {
    pushError(errors, 'email', 'El email es obligatorio');
  } else if (!EMAIL_REGEX.test(email.trim())) {
    pushError(errors, 'email', 'Formato de email inválido');
  }
  return { valid: errors.length === 0, errors };
};

export const validateResetPayload = (body) => {
  const errors = [];
  const { token, new_password } = body || {};
  if (typeof token !== 'string' || token.trim() === '') {
    pushError(errors, 'token', 'El token es obligatorio');
  }
  if (typeof new_password !== 'string' || new_password.length === 0) {
    pushError(errors, 'new_password', 'La nueva contraseña es obligatoria');
  }
  return { valid: errors.length === 0, errors };
};

export const validateChangePasswordPayload = (body) => {
  const errors = [];
  const { current_password, new_password } = body || {};
  if (typeof current_password !== 'string' || current_password.length === 0) {
    pushError(
      errors,
      'current_password',
      'La contraseña actual es obligatoria',
    );
  }
  if (typeof new_password !== 'string' || new_password.length === 0) {
    pushError(errors, 'new_password', 'La nueva contraseña es obligatoria');
  }
  return { valid: errors.length === 0, errors };
};

export default {
  validateLoginPayload,
  validateForgotPayload,
  validateResetPayload,
  validateChangePasswordPayload,
};
