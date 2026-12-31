/**
 * @file /public/js/utils/validators.js
 * @description Validadores de formulario (feedback inmediato). Replican las
 * reglas del backend pero NO las sustituyen. El backend sigue siendo la
 * fuente de verdad. Funciones puras, sin DOM, sin fetch.
 */

export const RIF_REGEX = /^[JGVEP]-\d{8}-\d$/;
export const CONTROL_NUMBER_REGEX = /^\d{2}-\d{8}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const isValidRif = (value) => RIF_REGEX.test((value || '').trim());

export const isValidControlNumber = (value) =>
  CONTROL_NUMBER_REGEX.test((value || '').trim());

export const isValidEmail = (value) => EMAIL_REGEX.test((value || '').trim());

export const validatePasswordStrength = (value) => {
  const v = value || '';
  if (v.length < 8) return { valid: false, message: 'Mínimo 8 caracteres' };
  if (!/[A-Za-z]/.test(v))
    return { valid: false, message: 'Debe incluir una letra' };
  if (!/\d/.test(v)) return { valid: false, message: 'Debe incluir un número' };
  return { valid: true };
};

export const isValidIsoDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
};

export const normalizeMetaKey = (raw) => {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 80);
};

export const humanizeError = (code, fallback = 'Ocurrió un error') => {
  const map = {
    UNAUTHENTICATED: 'Sesión expirada. Inicia sesión de nuevo.',
    INVALID_CREDENTIALS: 'Email o contraseña incorrectos.',
    VALIDATION_FAILED: 'Revisa los campos marcados.',
    FISCAL_VALIDATION_FAILED: 'Faltan o son inválidos los campos fiscales.',
    WEAK_PASSWORD: 'La contraseña no cumple los requisitos mínimos.',
    DUPLICATE_SKU: 'Ya existe un producto con ese SKU.',
    DUPLICATE_BARCODE: 'Ya existe un producto con ese código de barras.',
    DUPLICATE_RIF: 'Ya existe un proveedor con ese RIF.',
    DUPLICATE_INVOICE: 'Esta factura ya fue registrada para este proveedor.',
    CONCURRENT_EDIT:
      'Otro usuario modificó este registro. Recarga antes de guardar.',
    PRODUCT_LOCKED: 'Otro usuario está editando este producto.',
    NOT_LOCK_HOLDER: 'No tienes el lock de este producto.',
    INSUFFICIENT_STOCK: 'Stock insuficiente para uno o más productos.',
    PRESENTATION_NOT_FOUND: 'La presentación seleccionada no existe.',
    PRODUCT_NOT_FOUND: 'Producto no encontrado.',
    PURCHASE_NOT_FOUND: 'Compra no encontrada.',
    SALE_NOT_FOUND: 'Venta no encontrada.',
    AUDIT_NOT_FOUND: 'Registro de auditoría no encontrado.',
    RATE_LIMITED: 'Demasiados intentos. Espera unos minutos.',
    INTERNAL_ERROR: 'Error interno del servidor. Intenta de nuevo.',
  };
  return map[code] || fallback;
};
