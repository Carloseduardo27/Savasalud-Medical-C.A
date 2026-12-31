/**
 * @file /tests/purchase.validators.test.js
 * @description Tests unitarios de validadores de compras.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateFiscalFields,
  validateItems,
  validateOptionalFields,
} from '../src/models/validators/purchase.validator.js';

const VALID_FISCAL = {
  supplier_legal_name: 'Importadora XYZ, C.A.',
  supplier_rif: 'J-30123456-7',
  invoice_number: 'A-000123',
  control_number: '00-12345678',
  issue_date: '2025-11-20',
};

// --- Fiscal ---

test('fiscal: faltan los 5 campos → 5 errores', () => {
  const r = validateFiscalFields({});
  assert.equal(r.valid, false);
  assert.equal(r.errors.length, 5);
});

test('fiscal: RIF inválido → 1 error en supplier_rif', () => {
  const r = validateFiscalFields({ ...VALID_FISCAL, supplier_rif: 'INVALID' });
  assert.equal(r.valid, false);
  assert.equal(r.errors.length, 1);
  assert.equal(r.errors[0].field, 'supplier_rif');
});

test('fiscal: RIF con prefijo inválido (X) → error', () => {
  const r = validateFiscalFields({
    ...VALID_FISCAL,
    supplier_rif: 'X-12345678-9',
  });
  assert.equal(r.valid, false);
  assert.equal(r.errors[0].field, 'supplier_rif');
});

test('fiscal: control_number con formato libre → error', () => {
  const r = validateFiscalFields({
    ...VALID_FISCAL,
    control_number: 'ABC-123',
  });
  assert.equal(r.valid, false);
  assert.equal(r.errors[0].field, 'control_number');
});

test('fiscal: issue_date mal formada → error', () => {
  const r = validateFiscalFields({ ...VALID_FISCAL, issue_date: '20-11-2025' });
  assert.equal(r.valid, false);
  assert.equal(r.errors[0].field, 'issue_date');
});

test('fiscal: issue_date imposible (Feb 30) → error', () => {
  const r = validateFiscalFields({ ...VALID_FISCAL, issue_date: '2025-02-30' });
  assert.equal(r.valid, false);
  assert.equal(r.errors[0].field, 'issue_date');
});

test('fiscal: todos válidos → OK', () => {
  const r = validateFiscalFields(VALID_FISCAL);
  assert.equal(r.valid, true);
});

// --- Items ---

test('items: array vacío → 1 error', () => {
  const r = validateItems([]);
  assert.equal(r.valid, false);
  assert.equal(r.errors[0].field, 'items');
});

test('items: undefined → 1 error', () => {
  const r = validateItems(undefined);
  assert.equal(r.valid, false);
  assert.equal(r.errors[0].field, 'items');
});

test('items: falta product_id → error', () => {
  const r = validateItems([
    { presentation: 'caja', qty_presentation: 1, unit_cost: 10 },
  ]);
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'items[0].product_id'));
});

test('items: falta presentation → error', () => {
  const r = validateItems([
    { product_id: 1, qty_presentation: 1, unit_cost: 10 },
  ]);
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'items[0].presentation'));
});

test('items: qty_presentation = 0 → error', () => {
  const r = validateItems([
    { product_id: 1, presentation: 'caja', qty_presentation: 0, unit_cost: 10 },
  ]);
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'items[0].qty_presentation'));
});

test('items: unit_cost negativo → error', () => {
  const r = validateItems([
    { product_id: 1, presentation: 'caja', qty_presentation: 1, unit_cost: -1 },
  ]);
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'items[0].unit_cost'));
});

test('items: iva_rate > 100 → error', () => {
  const r = validateItems([
    {
      product_id: 1,
      presentation: 'caja',
      qty_presentation: 1,
      unit_cost: 10,
      iva_rate: 150,
    },
  ]);
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'items[0].iva_rate'));
});

test('items: item válido → OK', () => {
  const r = validateItems([
    {
      product_id: 1,
      presentation: 'caja',
      qty_presentation: 3,
      unit_cost: 12.5,
      iva_rate: 16,
    },
  ]);
  assert.equal(r.valid, true);
});

// --- Opcionales ---

test('opcionales: freight_cost negativo → error', () => {
  const r = validateOptionalFields({ freight_cost: -1 });
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'freight_cost'));
});

test('opcionales: currency_code no 3 letras → error', () => {
  const r = validateOptionalFields({ currency_code: 'US' });
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'currency_code'));
});

test('opcionales: warehouse_id 0 → error', () => {
  const r = validateOptionalFields({ warehouse_id: 0 });
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'warehouse_id'));
});

test('opcionales: exchange_rate negativo → error', () => {
  const r = validateOptionalFields({ exchange_rate: -5 });
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'exchange_rate'));
});

test('opcionales: todos válidos → OK', () => {
  const r = validateOptionalFields({
    supplier_id: 1,
    warehouse_id: 1,
    freight_cost: 25,
    currency_code: 'USD',
    exchange_rate: 36.5,
  });
  assert.equal(r.valid, true);
});
