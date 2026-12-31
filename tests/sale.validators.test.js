/**
 * @file /tests/sale.validators.test.js
 * @description Tests unitarios de validadores de ventas.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateSaleItems,
  validateOptionalFields,
} from '../src/models/validators/sale.validator.js';

const VALID_ITEM = {
  product_id: 1,
  presentation: 'unidad',
  qty_presentation: 2,
  unit_price: 15.5,
};

// --- Items ---

test('items: array vacío → 1 error', () => {
  const r = validateSaleItems([]);
  assert.equal(r.valid, false);
  assert.equal(r.errors[0].field, 'items');
});

test('items: undefined → 1 error', () => {
  const r = validateSaleItems(undefined);
  assert.equal(r.valid, false);
  assert.equal(r.errors[0].field, 'items');
});

test('items: falta product_id → error', () => {
  const r = validateSaleItems([
    { presentation: 'unidad', qty_presentation: 1, unit_price: 10 },
  ]);
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'items[0].product_id'));
});

test('items: falta presentation → error', () => {
  const r = validateSaleItems([
    { product_id: 1, qty_presentation: 1, unit_price: 10 },
  ]);
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'items[0].presentation'));
});

test('items: qty_presentation = 0 → error', () => {
  const r = validateSaleItems([{ ...VALID_ITEM, qty_presentation: 0 }]);
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'items[0].qty_presentation'));
});

test('items: unit_price negativo → error', () => {
  const r = validateSaleItems([{ ...VALID_ITEM, unit_price: -1 }]);
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'items[0].unit_price'));
});

test('items: unit_price = 0 → OK (permitido: obsequios)', () => {
  const r = validateSaleItems([{ ...VALID_ITEM, unit_price: 0 }]);
  assert.equal(r.valid, true);
});

test('items: item válido → OK', () => {
  const r = validateSaleItems([VALID_ITEM]);
  assert.equal(r.valid, true);
});

test('items: 2 items válidos → OK', () => {
  const r = validateSaleItems([VALID_ITEM, VALID_ITEM]);
  assert.equal(r.valid, true);
});

// --- Opcionales ---

test('opcionales: customer_id 0 → error', () => {
  const r = validateOptionalFields({ customer_id: 0 });
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'customer_id'));
});

test('opcionales: customer_id null → OK', () => {
  const r = validateOptionalFields({ customer_id: null });
  assert.equal(r.valid, true);
});

test('opcionales: warehouse_id 0 → error', () => {
  const r = validateOptionalFields({ warehouse_id: 0 });
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'warehouse_id'));
});

test('opcionales: discount negativo → error', () => {
  const r = validateOptionalFields({ discount: -5 });
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'discount'));
});

test('opcionales: currency_code no 3 letras → error', () => {
  const r = validateOptionalFields({ currency_code: 'US' });
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'currency_code'));
});

test('opcionales: todos válidos → OK', () => {
  const r = validateOptionalFields({
    customer_id: 5,
    warehouse_id: 1,
    discount: 10,
    currency_code: 'USD',
  });
  assert.equal(r.valid, true);
});
