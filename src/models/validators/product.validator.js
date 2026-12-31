/**
 * @file /src/models/validators/product.validator.js
 * @description Validadores de payloads de productos.
 */

const MAX_SKU = 50;
const MAX_BARCODE = 100;
const MAX_NAME = 255;
const MAX_CATEGORY = 100;
const MAX_BASE_UNIT = 20;

const push = (errors, field, message) => errors.push({ field, message });

export const validateProductCreatePayload = (body) => {
  const errors = [];
  const b = body || {};

  if (typeof b.sku !== 'string' || b.sku.trim() === '') {
    push(errors, 'sku', 'El SKU es obligatorio');
  } else if (b.sku.trim().length > MAX_SKU) {
    push(errors, 'sku', `El SKU no puede superar ${MAX_SKU} caracteres`);
  }

  if (typeof b.name !== 'string' || b.name.trim() === '') {
    push(errors, 'name', 'El nombre es obligatorio');
  } else if (b.name.trim().length > MAX_NAME) {
    push(errors, 'name', `El nombre no puede superar ${MAX_NAME} caracteres`);
  }

  if (typeof b.base_unit !== 'string' || b.base_unit.trim() === '') {
    push(errors, 'base_unit', 'La unidad base es obligatoria');
  } else if (b.base_unit.trim().length > MAX_BASE_UNIT) {
    push(
      errors,
      'base_unit',
      `La unidad base no puede superar ${MAX_BASE_UNIT} caracteres`,
    );
  }

  if (b.barcode !== undefined && b.barcode !== null && b.barcode !== '') {
    if (typeof b.barcode !== 'string') {
      push(errors, 'barcode', 'El barcode debe ser texto');
    } else if (b.barcode.trim().length > MAX_BARCODE) {
      push(
        errors,
        'barcode',
        `El barcode no puede superar ${MAX_BARCODE} caracteres`,
      );
    }
  }

  if (b.category !== undefined && b.category !== null && b.category !== '') {
    if (typeof b.category !== 'string') {
      push(errors, 'category', 'La categoría debe ser texto');
    } else if (b.category.trim().length > MAX_CATEGORY) {
      push(
        errors,
        'category',
        `La categoría no puede superar ${MAX_CATEGORY} caracteres`,
      );
    }
  }

  if (b.stock_minimo !== undefined && b.stock_minimo !== null) {
    const n = Number(b.stock_minimo);
    if (Number.isNaN(n) || n < 0) {
      push(errors, 'stock_minimo', 'Debe ser un número mayor o igual a 0');
    }
  }

  if (b.punto_reorden !== undefined && b.punto_reorden !== null) {
    const n = Number(b.punto_reorden);
    if (Number.isNaN(n) || n < 0) {
      push(errors, 'punto_reorden', 'Debe ser un número mayor o igual a 0');
    }
  }

  return { valid: errors.length === 0, errors };
};

export const validateProductUpdatePayload = (body) => {
  const errors = [];
  const b = body || {};

  if (b.version === undefined || b.version === null) {
    push(errors, 'version', 'La versión es obligatoria para actualizar');
  } else if (!Number.isInteger(Number(b.version)) || Number(b.version) < 1) {
    push(errors, 'version', 'La versión debe ser un entero >= 1');
  }

  if (b.sku !== undefined) {
    if (typeof b.sku !== 'string' || b.sku.trim() === '') {
      push(errors, 'sku', 'El SKU no puede estar vacío');
    } else if (b.sku.trim().length > MAX_SKU) {
      push(errors, 'sku', `El SKU no puede superar ${MAX_SKU} caracteres`);
    }
  }

  if (b.name !== undefined) {
    if (typeof b.name !== 'string' || b.name.trim() === '') {
      push(errors, 'name', 'El nombre no puede estar vacío');
    } else if (b.name.trim().length > MAX_NAME) {
      push(errors, 'name', `El nombre no puede superar ${MAX_NAME} caracteres`);
    }
  }

  if (b.base_unit !== undefined) {
    if (typeof b.base_unit !== 'string' || b.base_unit.trim() === '') {
      push(errors, 'base_unit', 'La unidad base no puede estar vacía');
    } else if (b.base_unit.trim().length > MAX_BASE_UNIT) {
      push(
        errors,
        'base_unit',
        `La unidad base no puede superar ${MAX_BASE_UNIT} caracteres`,
      );
    }
  }

  if (b.barcode !== undefined && b.barcode !== null && b.barcode !== '') {
    if (typeof b.barcode !== 'string') {
      push(errors, 'barcode', 'El barcode debe ser texto');
    } else if (b.barcode.trim().length > MAX_BARCODE) {
      push(
        errors,
        'barcode',
        `El barcode no puede superar ${MAX_BARCODE} caracteres`,
      );
    }
  }

  if (b.category !== undefined && b.category !== null && b.category !== '') {
    if (typeof b.category !== 'string') {
      push(errors, 'category', 'La categoría debe ser texto');
    } else if (b.category.trim().length > MAX_CATEGORY) {
      push(
        errors,
        'category',
        `La categoría no puede superar ${MAX_CATEGORY} caracteres`,
      );
    }
  }

  if (b.stock_minimo !== undefined && b.stock_minimo !== null) {
    const n = Number(b.stock_minimo);
    if (Number.isNaN(n) || n < 0) {
      push(errors, 'stock_minimo', 'Debe ser un número mayor o igual a 0');
    }
  }

  if (b.punto_reorden !== undefined && b.punto_reorden !== null) {
    const n = Number(b.punto_reorden);
    if (Number.isNaN(n) || n < 0) {
      push(errors, 'punto_reorden', 'Debe ser un número mayor o igual a 0');
    }
  }

  return { valid: errors.length === 0, errors };
};

export default { validateProductCreatePayload, validateProductUpdatePayload };
