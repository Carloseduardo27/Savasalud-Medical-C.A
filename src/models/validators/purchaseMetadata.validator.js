/**
 * @file /src/models/validators/purchaseMetadata.validator.js
 * @description Validación y normalización de metadata clave-valor.
 * Normalización: lowercase, espacios→_, sin diacríticos, sin chars especiales, max 80.
 */

const MAX_KEY = 80;
const MAX_VALUE = 2000;

const push = (errors, field, message) => errors.push({ field, message });

/**
 * Normaliza una clave: minúsculas, espacios→_, sin diacríticos,
 * solo [a-z0-9_], max 80 chars.
 */
export const normalizeMetaKey = (key) => {
  if (typeof key !== 'string') return '';
  return key
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, MAX_KEY);
};

export const validateMetadata = (metadata) => {
  const errors = [];

  if (metadata === undefined || metadata === null) {
    return { valid: true, errors: [] };
  }

  if (!Array.isArray(metadata)) {
    push(errors, 'metadata', 'Debe ser un array de { key, value }');
    return { valid: false, errors };
  }

  const seenKeys = new Set();

  metadata.forEach((entry, idx) => {
    const prefix = `metadata[${idx}]`;
    const e = entry || {};

    if (typeof e.key !== 'string' || e.key.trim() === '') {
      push(errors, `${prefix}.key`, 'La clave es obligatoria');
      return;
    }

    if (typeof e.value !== 'string' || e.value.trim() === '') {
      push(errors, `${prefix}.value`, 'El valor es obligatorio');
      return;
    }

    if (e.value.trim().length > MAX_VALUE) {
      push(
        errors,
        `${prefix}.value`,
        `No puede superar ${MAX_VALUE} caracteres`,
      );
      return;
    }

    const normalized = normalizeMetaKey(e.key);
    if (normalized.length === 0) {
      push(errors, `${prefix}.key`, 'La clave queda vacía tras normalización');
      return;
    }

    if (seenKeys.has(normalized)) {
      push(errors, `${prefix}.key`, `Clave duplicada: "${normalized}"`);
    } else {
      seenKeys.add(normalized);
    }
  });

  return { valid: errors.length === 0, errors };
};

export const normalizeMetadata = (metadata) => {
  if (!Array.isArray(metadata)) return [];
  const out = [];
  for (const e of metadata) {
    if (!e || typeof e.key !== 'string' || typeof e.value !== 'string')
      continue;
    const key = normalizeMetaKey(e.key);
    const value = e.value.trim();
    if (key.length > 0 && value.length > 0) {
      out.push({ key, value });
    }
  }
  return out;
};

export default {
  normalizeMetaKey,
  validateMetadata,
  normalizeMetadata,
};
