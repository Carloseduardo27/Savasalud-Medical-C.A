/**
 * @file /tests/supplierCustomer.validators.test.js
 * @description Tests unitarios de validadores de suppliers y customers.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateSupplierCreatePayload,
  validateSupplierUpdatePayload,
} from '../src/models/validators/supplier.validator.js';
import {
  validateCustomerCreatePayload,
  validateCustomerUpdatePayload,
} from '../src/models/validators/customer.validator.js';

// --- Supplier ---

test('supplier create: faltantes → 2 errores (legal_name, rif)', () => {
  const r = validateSupplierCreatePayload({});
  assert.equal(r.valid, false);
  assert.equal(r.errors.length, 2);
  const fields = r.errors.map((e) => e.field).sort();
  assert.deepEqual(fields, ['legal_name', 'rif']);
});

test('supplier create: RIF inválido → error', () => {
  const r = validateSupplierCreatePayload({
    legal_name: 'Proveedor Test',
    rif: 'X-12345678-9',
  });
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'rif'));
});

test('supplier create: RIF con formato incorrecto (pocos dígitos)', () => {
  const r = validateSupplierCreatePayload({
    legal_name: 'Proveedor',
    rif: 'J-1234-9',
  });
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'rif'));
});

test('supplier create: RIF válido (J-12345678-9) → OK', () => {
  const r = validateSupplierCreatePayload({
    legal_name: 'Proveedor Test',
    rif: 'J-12345678-9',
  });
  assert.equal(r.valid, true);
});

test('supplier create: email inválido → error', () => {
  const r = validateSupplierCreatePayload({
    legal_name: 'Proveedor',
    rif: 'J-12345678-9',
    email: 'no-es-email',
  });
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'email'));
});

test('supplier create: válido completo', () => {
  const r = validateSupplierCreatePayload({
    legal_name: 'Proveedor Completo',
    rif: 'V-11111111-1',
    email: 'p@ejemplo.com',
    phone: '+58-414-1234567',
    contact_name: 'Juan Pérez',
    address: 'Av. Principal, Caracas',
  });
  assert.equal(r.valid, true);
});

test('supplier update: RIF vacío → error (rif sigue siendo obligatorio)', () => {
  const r = validateSupplierUpdatePayload({ rif: '' });
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'rif'));
});

test('supplier update: legal_name vacío → error', () => {
  const r = validateSupplierUpdatePayload({ legal_name: '   ' });
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'legal_name'));
});

// --- Customer ---

test('customer create: sin name → 1 error', () => {
  const r = validateCustomerCreatePayload({});
  assert.equal(r.valid, false);
  assert.equal(r.errors.length, 1);
  assert.equal(r.errors[0].field, 'name');
});

test('customer create: sin RIF → OK', () => {
  const r = validateCustomerCreatePayload({ name: 'Cliente Sin RIF' });
  assert.equal(r.valid, true);
});

test('customer create: RIF inválido → error', () => {
  const r = validateCustomerCreatePayload({
    name: 'Cliente',
    rif: 'INVALIDO',
  });
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.field === 'rif'));
});

test('customer create: RIF válido → OK', () => {
  const r = validateCustomerCreatePayload({
    name: 'Cliente Con RIF',
    rif: 'J-98765432-1',
  });
  assert.equal(r.valid, true);
});

test('customer update: RIF null → OK (limpiar RIF)', () => {
  const r = validateCustomerUpdatePayload({ rif: null });
  assert.equal(r.valid, true);
});

test('customer update: RIF vacío → OK (limpiar RIF)', () => {
  const r = validateCustomerUpdatePayload({ rif: '' });
  assert.equal(r.valid, true);
});
