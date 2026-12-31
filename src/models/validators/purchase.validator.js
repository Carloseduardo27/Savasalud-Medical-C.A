/**
 * @file /src/models/validators/purchase.validator.js
 * @description Validadores de payloads de compras con blindaje fiscal.
 * Fiscal (5 campos obligatorios) + items + opcionales.
 */

const RIF_REGEX = /^[JGVEP]-\d{8}-\d$/;
const CONTROL_NUMBER_REGEX = /^\d{2}-\d{8}$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const MAX_LEGAL_NAME = 200;
const MAX_INVOICE = 50;
const MAX_CONTROL = 50;

const push = (errors, field, message) => errors.push({ field, message });

const isValidDate = (dateStr) => {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3) return false;
  const [y, m, d] = parts;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
};

export const validateFiscalFields = (body) => {
  const errors = [];
  const b = body || {};

  if (
    typeof b.supplier_legal_name !== 'string' ||
    b.supplier_legal_name.trim() === ''
  ) {
    push(
      errors,
      'supplier_legal_name',
      'La razón social del proveedor es obligatoria',
    );
  } else if (b.supplier_legal_name.trim().length > MAX_LEGAL_NAME) {
    push(
      errors,
      'supplier_legal_name',
      `No puede superar ${MAX_LEGAL_NAME} caracteres`,
    );
  }

  if (typeof b.supplier_rif !== 'string' || b.supplier_rif.trim() === '') {
    push(errors, 'supplier_rif', 'El RIF del proveedor es obligatorio');
  } else if (!RIF_REGEX.test(b.supplier_rif.trim())) {
    push(errors, 'supplier_rif', 'Formato de RIF inválido (ej: J-12345678-9)');
  }

  if (typeof b.invoice_number !== 'string' || b.invoice_number.trim() === '') {
    push(errors, 'invoice_number', 'El número de factura es obligatorio');
  } else if (b.invoice_number.trim().length > MAX_INVOICE) {
    push(
      errors,
      'invoice_number',
      `No puede superar ${MAX_INVOICE} caracteres`,
    );
  }

  if (typeof b.control_number !== 'string' || b.control_number.trim() === '') {
    push(errors, 'control_number', 'El número de control es obligatorio');
  } else if (!CONTROL_NUMBER_REGEX.test(b.control_number.trim())) {
    push(
      errors,
      'control_number',
      'Formato de N° Control inválido SENIAT (ej: 00-12345678)',
    );
  }

  if (typeof b.issue_date !== 'string' || b.issue_date.trim() === '') {
    push(errors, 'issue_date', 'La fecha de emisión es obligatoria');
  } else if (!DATE_REGEX.test(b.issue_date.trim())) {
    push(errors, 'issue_date', 'Formato inválido (debe ser YYYY-MM-DD)');
  } else if (!isValidDate(b.issue_date.trim())) {
    push(errors, 'issue_date', 'Fecha inválida');
  }

  return { valid: errors.length === 0, errors };
};

export const validateItems = (items) => {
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

    if (it.unit_cost === undefined || it.unit_cost === null) {
      push(errors, `${prefix}.unit_cost`, 'El costo unitario es obligatorio');
    } else if (!(Number(it.unit_cost) >= 0)) {
      push(errors, `${prefix}.unit_cost`, 'Debe ser mayor o igual a 0');
    }

    if (it.iva_rate !== undefined && it.iva_rate !== null) {
      const rate = Number(it.iva_rate);
      if (Number.isNaN(rate) || rate < 0 || rate > 100) {
        push(errors, `${prefix}.iva_rate`, 'Debe estar entre 0 y 100');
      }
    }
  });

  return { valid: errors.length === 0, errors };
};

export const validateOptionalFields = (body) => {
  const errors = [];
  const b = body || {};

  if (b.supplier_id !== undefined && b.supplier_id !== null) {
    if (!Number.isInteger(Number(b.supplier_id)) || Number(b.supplier_id) < 1) {
      push(errors, 'supplier_id', 'Debe ser un entero positivo');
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

  if (b.freight_cost !== undefined && b.freight_cost !== null) {
    const f = Number(b.freight_cost);
    if (Number.isNaN(f) || f < 0) {
      push(errors, 'freight_cost', 'Debe ser mayor o igual a 0');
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

  if (b.exchange_rate !== undefined && b.exchange_rate !== null) {
    const rate = Number(b.exchange_rate);
    if (Number.isNaN(rate) || rate <= 0) {
      push(errors, 'exchange_rate', 'Debe ser mayor a 0');
    }
  }

  return { valid: errors.length === 0, errors };
};

export default {
  validateFiscalFields,
  validateItems,
  validateOptionalFields,
};
