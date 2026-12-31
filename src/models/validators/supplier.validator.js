/**
 * @file /src/models/validators/supplier.validator.js
 * @description Validadores de payloads de proveedores.
 */

const MAX_LEGAL_NAME = 200;
const MAX_RIF = 20;
const MAX_PHONE = 30;
const MAX_EMAIL = 100;
const MAX_CONTACT_NAME = 100;

const RIF_REGEX = /^[JGVEP]-\d{8}-\d$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const push = (errors, field, message) => errors.push({ field, message });

const validateRif = (rif, errors, required) => {
  if (rif === undefined || rif === null) {
    if (required) push(errors, 'rif', 'El RIF es obligatorio');
    return;
  }
  if (typeof rif !== 'string') {
    push(errors, 'rif', 'El RIF debe ser texto');
    return;
  }
  const trimmed = rif.trim();
  if (trimmed === '') {
    if (required) push(errors, 'rif', 'El RIF es obligatorio');
    return;
  }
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

const validateContactName = (contactName, errors) => {
  if (contactName === undefined || contactName === null) return;
  if (typeof contactName !== 'string') {
    push(errors, 'contact_name', 'El contacto debe ser texto');
    return;
  }
  if (contactName.trim().length > MAX_CONTACT_NAME) {
    push(
      errors,
      'contact_name',
      `El contacto no puede superar ${MAX_CONTACT_NAME} caracteres`,
    );
  }
};

export const validateSupplierCreatePayload = (body) => {
  const errors = [];
  const b = body || {};

  if (typeof b.legal_name !== 'string' || b.legal_name.trim() === '') {
    push(errors, 'legal_name', 'La razón social es obligatoria');
  } else if (b.legal_name.trim().length > MAX_LEGAL_NAME) {
    push(
      errors,
      'legal_name',
      `La razón social no puede superar ${MAX_LEGAL_NAME} caracteres`,
    );
  }

  validateRif(b.rif, errors, true);
  validateEmail(b.email, errors);
  validatePhone(b.phone, errors);
  validateContactName(b.contact_name, errors);

  return { valid: errors.length === 0, errors };
};

export const validateSupplierUpdatePayload = (body) => {
  const errors = [];
  const b = body || {};

  if (b.legal_name !== undefined) {
    if (typeof b.legal_name !== 'string' || b.legal_name.trim() === '') {
      push(errors, 'legal_name', 'La razón social no puede estar vacía');
    } else if (b.legal_name.trim().length > MAX_LEGAL_NAME) {
      push(
        errors,
        'legal_name',
        `La razón social no puede superar ${MAX_LEGAL_NAME} caracteres`,
      );
    }
  }

  if (b.rif !== undefined) {
    validateRif(b.rif, errors, true);
  }

  validateEmail(b.email, errors);
  validatePhone(b.phone, errors);
  validateContactName(b.contact_name, errors);

  return { valid: errors.length === 0, errors };
};

export default { validateSupplierCreatePayload, validateSupplierUpdatePayload };
