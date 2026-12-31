/**
 * @file /src/models/validators/sale.validator.js
 * @description Validadores de payloads de ventas.
 */

const push = (errors, field, message) => errors.push({ field, message });

export const validateSaleItems = (items) => {
  const errors = [];

  if (!Array.isArray(items) || items.length === 0) {
    push(errors, 'items', 'Debe incluir al menos un ítem');
    return { valid: false, errors };
  }

  items.forEach((item, idx) => {
    const prefix = `items[${idx}]`;
    const it = item || {};

    if (
      it.product_id === undefined ||
      it.product_id === null ||
      it.product_id === ''
    ) {
      push(errors, `${prefix}.product_id`, 'product_id es obligatorio');
    } else if (
      !Number.isInteger(Number(it.product_id)) ||
      Number(it.product_id) < 1
    ) {
      push(errors, `${prefix}.product_id`, 'Debe ser un entero positivo');
    }

    if (typeof it.presentation !== 'string' || it.presentation.trim() === '') {
      push(errors, `${prefix}.presentation`, 'La presentación es obligatoria');
    }

    if (it.qty_presentation === undefined || it.qty_presentation === null) {
      push(errors, `${prefix}.qty_presentation`, 'La cantidad es obligatoria');
    } else if (!(Number(it.qty_presentation) > 0)) {
      push(errors, `${prefix}.qty_presentation`, 'Debe ser mayor a 0');
    }

    if (it.unit_price === undefined || it.unit_price === null) {
      push(errors, `${prefix}.unit_price`, 'El precio unitario es obligatorio');
    } else if (!(Number(it.unit_price) >= 0)) {
      push(errors, `${prefix}.unit_price`, 'Debe ser mayor o igual a 0');
    }
  });

  return { valid: errors.length === 0, errors };
};

export const validateOptionalFields = (body) => {
  const errors = [];
  const b = body || {};

  if (b.customer_id !== undefined && b.customer_id !== null) {
    if (!Number.isInteger(Number(b.customer_id)) || Number(b.customer_id) < 1) {
      push(errors, 'customer_id', 'Debe ser un entero positivo');
    }
  }

  if (b.warehouse_id !== undefined && b.warehouse_id !== null) {
    if (
      !Number.isInteger(Number(b.warehouse_id)) ||
      Number(b.warehouse_id) < 1
    ) {
      push(errors, 'warehouse_id', 'Debe ser un entero positivo');
    }
  }

  if (b.discount !== undefined && b.discount !== null) {
    const d = Number(b.discount);
    if (Number.isNaN(d) || d < 0) {
      push(errors, 'discount', 'Debe ser mayor o igual a 0');
    }
  }

  if (b.currency_code !== undefined && b.currency_code !== null) {
    if (
      typeof b.currency_code !== 'string' ||
      b.currency_code.trim().length !== 3
    ) {
      push(
        errors,
        'currency_code',
        'Debe ser un código de 3 letras (ej: VES, USD)',
      );
    }
  }

  return { valid: errors.length === 0, errors };
};

export default { validateSaleItems, validateOptionalFields };
