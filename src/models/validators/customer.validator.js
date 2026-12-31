/**
 * @file /src/models/validators/customer.validator.js
 * @description Validadores de payloads de clientes. El RIF es opcional.
 */

const MAX_NAME = 200;
const MAX_RIF = 20;
const MAX_PHONE = 30;
const MAX_EMAIL = 100;

const RIF_REGEX = /^[JGVEP]-\d{8}-\d$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const push = (errors, field, message) => errors.push({ field, message });

const validateRif = (rif, errors) => {
  if (rif === undefined || rif === null) return;
  if (typeof rif !== 'string') {
    push(errors, 'rif', 'El RIF debe ser texto');
    return;
  }
  const trimmed = rif.trim();
  if (trimmed === '') return;
  if (trimmed.length > MAX_RIF) {
    push(errors, 'rif', `El RIF no puede superar ${MAX_RIF} caracteres`);
    return;
  }
  if (!RIF_REGEX.test(trimmed)) {
    push(errors, 'rif', 'Formato de RIF inválido (ej: J-12345678-9)');
  }
};

const validateEmail = (email, errors) => {
  if (email === undefined || email === null) return;
  if (typeof email !== 'string') {
    push(errors, 'email', 'El email debe ser texto');
    return;
  }
  const trimmed = email.trim();
  if (trimmed.length === 0) return;
  if (trimmed.length > MAX_EMAIL) {
    push(errors, 'email', `El email no puede superar ${MAX_EMAIL} caracteres`);
    return;
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    push(errors, 'email', 'Formato de email inválido');
  }
};

const validatePhone = (phone, errors) => {
  if (phone === undefined || phone === null) return;
  if (typeof phone !== 'string') {
    push(errors, 'phone', 'El teléfono debe ser texto');
    return;
  }
  if (phone.trim().length > MAX_PHONE) {
    push(
      errors,
      'phone',
      `El teléfono no puede superar ${MAX_PHONE} caracteres`,
    );
  }
};

export const validateCustomerCreatePayload = (body) => {
  const errors = [];
  const b = body || {};

  if (typeof b.name !== 'string' || b.name.trim() === '') {
    push(errors, 'name', 'El nombre es obligatorio');
  } else if (b.name.trim().length > MAX_NAME) {
    push(errors, 'name', `El nombre no puede superar ${MAX_NAME} caracteres`);
  }

  validateRif(b.rif, errors);
  validateEmail(b.email, errors);
  validatePhone(b.phone, errors);

  return { valid: errors.length === 0, errors };
};

export const validateCustomerUpdatePayload = (body) => {
  const errors = [];
  const b = body || {};

  if (b.name !== undefined) {
    if (typeof b.name !== 'string' || b.name.trim() === '') {
      push(errors, 'name', 'El nombre no puede estar vacío');
    } else if (b.name.trim().length > MAX_NAME) {
      push(errors, 'name', `El nombre no puede superar ${MAX_NAME} caracteres`);
    }
  }

  validateRif(b.rif, errors);
  validateEmail(b.email, errors);
  validatePhone(b.phone, errors);

  return { valid: errors.length === 0, errors };
};

export default { validateCustomerCreatePayload, validateCustomerUpdatePayload };
