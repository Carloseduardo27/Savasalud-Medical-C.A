/**
 * @file /tests/catalog.view.test.js
 * @description Tests unitarios de la vista JSON de catálogo.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import catalogView from '../src/views/json/catalog.view.js';

test('productOk envuelve el producto', () => {
  const out = catalogView.productOk({ id: 1, sku: 'A', name: 'N' });
  assert.deepEqual(out, { product: { id: 1, sku: 'A', name: 'N' } });
});

test('productList envuelve data + meta', () => {
  const out = catalogView.productList([{ id: 1 }], {
    page: 1,
    limit: 20,
    total: 1,
  });
  assert.deepEqual(out, {
    data: [{ id: 1 }],
    meta: { page: 1, limit: 20, total: 1 },
  });
});

test('presentationOk envuelve la presentación', () => {
  const out = catalogView.presentationOk({ id: 5, name: 'Caja', factor: 12 });
  assert.deepEqual(out, { presentation: { id: 5, name: 'Caja', factor: 12 } });
});

test('presentationList envuelve el array', () => {
  const out = catalogView.presentationList([{ id: 1 }]);
  assert.deepEqual(out, { presentations: [{ id: 1 }] });
});

test('lockGranted devuelve formato esperado', () => {
  const out = catalogView.lockGranted(
    '2026-12-16T10:00:00.000Z',
    '2026-12-16T10:15:00.000Z',
  );
  assert.deepEqual(out, {
    granted: true,
    locked_at: '2026-12-16T10:00:00.000Z',
    expires_at: '2026-12-16T10:15:00.000Z',
  });
});

test('message envuelve texto', () => {
  assert.deepEqual(catalogView.message('ok'), { message: 'ok' });
});
