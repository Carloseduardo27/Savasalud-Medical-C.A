/**
 * @file /src/models/validators/password.validator.js
 * @description Reglas de fortaleza: mínimo 8 chars, 1 letra, 1 número.
 */

export const validatePasswordStrength = (password) => {
  const errors = [];
  if (typeof password !== 'string' || password.length === 0) {
    return { valid: false, errors: ['La contraseña es obligatoria'] };
  }
  if (password.length < 8) errors.push('Debe tener al menos 8 caracteres');
  if (!/[a-zA-Z]/.test(password))
    errors.push('Debe contener al menos una letra');
  if (!/[0-9]/.test(password)) errors.push('Debe contener al menos un número');
  return { valid: errors.length === 0, errors };
};

export default { validatePasswordStrength };
