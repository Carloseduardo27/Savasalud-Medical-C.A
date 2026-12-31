/**
 * @file /src/models/validators/productPresentation.validator.js
 * @description Validadores de payloads de presentaciones de producto.
 */

const MAX_NAME = 50;
const push = (errors, field, message) => errors.push({ field, message });

export const validatePresentationCreatePayload = (body) => {
  const errors = [];
  const b = body || {};

  if (typeof b.name !== 'string' || b.name.trim() === '') {
    push(errors, 'name', 'El nombre es obligatorio');
  } else if (b.name.trim().length > MAX_NAME) {
    push(errors, 'name', `El nombre no puede superar ${MAX_NAME} caracteres`);
  }

  if (b.factor === undefined || b.factor === null) {
    push(errors, 'factor', 'El factor es obligatorio');
  } else {
    const f = Number(b.factor);
    if (Number.isNaN(f) || f <= 0) {
      push(errors, 'factor', 'El factor debe ser mayor a 0');
    }
  }

  return { valid: errors.length === 0, errors };
};

export const validatePresentationUpdatePayload = (body) => {
  const errors = [];
  const b = body || {};

  if (b.name !== undefined) {
    if (typeof b.name !== 'string' || b.name.trim() === '') {
      push(errors, 'name', 'El nombre no puede estar vacío');
    } else if (b.name.trim().length > MAX_NAME) {
      push(errors, 'name', `El nombre no puede superar ${MAX_NAME} caracteres`);
    }
  }

  if (b.factor !== undefined) {
    const f = Number(b.factor);
    if (Number.isNaN(f) || f <= 0) {
      push(errors, 'factor', 'El factor debe ser mayor a 0');
    }
  }

  return { valid: errors.length === 0, errors };
};

export default {
  validatePresentationCreatePayload,
  validatePresentationUpdatePayload,
};
