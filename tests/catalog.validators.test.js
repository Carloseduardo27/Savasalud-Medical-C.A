/**
 * @file /tests/catalog.validators.test.js
 * @description Tests unitarios de validadores de catálogo.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateProductCreatePayload,
  validateProductUpdatePayload,
} from '../src/models/validators/product.validator.js';
import {
  validatePresentationCreatePayload,
  validatePresentationUpdatePayload,
} from '../src/models/validators/productPresentation.validator.js';

test('product create: faltantes → 3 errores (sku, name, base_unit)', () => {
  const r = validateProductCreatePayload({});
  assert.equal(r.valid, false);
  assert.equal(r.errors.length, 3);
  const fields = r.errors.map((e) => e.field).sort();
  assert.deepEqual(fields, ['base_unit', 'name', 'sku']);
});

test('product create: mínimo válido', () => {
  const r = validateProductCreatePayload({
    sku: 'SKU-001',
    name: 'Producto',
    base_unit: 'unidad',
  });
  assert.equal(r.valid, true);
});

test('product create: stock_minimo negativo → error', () => {
  const r = validateProductCreatePayload({
    sku: 'S',
    name: 'N',
    base_unit: 'u',
    stock_minimo: -1,
  });
  assert.equal(r.valid, false);
  assert.equal(r.errors.length, 1);
  assert.equal(r.errors[0].field, 'stock_minimo');
});

test('product create: punto_reorden negativo → error', () => {
  const r = validateProductCreatePayload({
    sku: 'S',
    name: 'N',
    base_unit: 'u',
    punto_reorden: -0.5,
  });
  assert.equal(r.valid, false);
  assert.equal(r.errors[0].field, 'punto_reorden');
});

test('product update: sin version → error', () => {
  const r = validateProductUpdatePayload({ name: 'N' });
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'version'));
});

test('product update: version inválido (no entero) → error', () => {
  const r = validateProductUpdatePayload({ version: 1.5 });
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'version'));
});

test('product update: version 0 → error', () => {
  const r = validateProductUpdatePayload({ version: 0 });
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'version'));
});

test('product update: válido con solo version', () => {
  const r = validateProductUpdatePayload({ version: 1 });
  assert.equal(r.valid, true);
});

test('presentation create: faltantes → 2 errores', () => {
  const r = validatePresentationCreatePayload({});
  assert.equal(r.valid, false);
  assert.equal(r.errors.length, 2);
  const fields = r.errors.map((e) => e.field).sort();
  assert.deepEqual(fields, ['factor', 'name']);
});

test('presentation create: factor 0 → error', () => {
  const r = validatePresentationCreatePayload({ name: 'Caja', factor: 0 });
  assert.equal(r.valid, false);
  assert.equal(r.errors[0].field, 'factor');
});

test('presentation create: factor negativo → error', () => {
  const r = validatePresentationCreatePayload({ name: 'Caja', factor: -5 });
  assert.equal(r.valid, false);
  assert.equal(r.errors[0].field, 'factor');
});

test('presentation create: válido', () => {
  const r = validatePresentationCreatePayload({ name: 'Caja', factor: 12 });
  assert.equal(r.valid, true);
});

test('presentation update: válido con solo factor', () => {
  const r = validatePresentationUpdatePayload({ factor: 24 });
  assert.equal(r.valid, true);
});

test('presentation update: factor inválido → error', () => {
  const r = validatePresentationUpdatePayload({ factor: 0 });
  assert.equal(r.valid, false);
  assert.equal(r.errors[0].field, 'factor');
});
