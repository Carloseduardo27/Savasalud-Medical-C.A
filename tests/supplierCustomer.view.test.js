/**
 * @file /tests/supplierCustomer.view.test.js
 * @description Tests unitarios de la vista de suppliers y customers.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import catalogView from '../src/views/json/catalog.view.js';

test('supplierOk envuelve el proveedor', () => {
  const out = catalogView.supplierOk({ id: 1, legal_name: 'X', rif: 'J-1-1' });
  assert.deepEqual(out, { supplier: { id: 1, legal_name: 'X', rif: 'J-1-1' } });
});

test('supplierList envuelve data + meta', () => {
  const out = catalogView.supplierList([{ id: 1 }], {
    page: 1,
    limit: 20,
    total: 1,
  });
  assert.deepEqual(out, {
    data: [{ id: 1 }],
    meta: { page: 1, limit: 20, total: 1 },
  });
});

test('customerOk envuelve el cliente', () => {
  const out = catalogView.customerOk({ id: 2, name: 'Y' });
  assert.deepEqual(out, { customer: { id: 2, name: 'Y' } });
});

test('customerList envuelve data + meta', () => {
  const out = catalogView.customerList([{ id: 2 }], {
    page: 1,
    limit: 20,
    total: 1,
  });
  assert.deepEqual(out, {
    data: [{ id: 2 }],
    meta: { page: 1, limit: 20, total: 1 },
  });
});
