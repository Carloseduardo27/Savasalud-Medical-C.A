/**
 * @file /tests/catalog.integration.test.js
 * @description Tests de integración HTTP del módulo catálogo. Opt-in con RUN_INTEGRATION_TESTS=1.
 */

import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import 'dotenv/config';

const RUN =
  process.env.RUN_INTEGRATION_TESTS === '1' &&
  Boolean(process.env.DATABASE_URL);
const t = RUN ? test : test.skip;

let app;
let pool;
let server;
let baseUrl;
let TEST_EMAIL_A;
let TEST_EMAIL_B;
let TEST_PASSWORD;
let TEST_USER_A_ID;
let TEST_USER_B_ID;
let SID_A;
let SID_B;
let SKU_PREFIX;

if (RUN) {
  const serverModule = await import('../src/server.js');
  app = serverModule.default;
  const dbModule = await import('../src/config/db.js');
  pool = dbModule.pool;

  before(async () => {
    const runId = crypto.randomUUID().slice(0, 8);
    SKU_PREFIX = `TEST-${runId}`;
    TEST_EMAIL_A = `test-cat-${runId}-a@test.local`;
    TEST_EMAIL_B = `test-cat-${runId}-b@test.local`;
    TEST_PASSWORD = 'TestPass123';
    const hash = await bcrypt.hash(TEST_PASSWORD, 4);

    const { rows: rowsA } = await pool.query(
      'INSERT INTO users (email, password_hash, nombre, rol, active) VALUES ($1, $2, $3, $4, true) RETURNING id',
      [TEST_EMAIL_A, hash, 'Test A', 'admin'],
    );
    TEST_USER_A_ID = rowsA[0].id;

    const { rows: rowsB } = await pool.query(
      'INSERT INTO users (email, password_hash, nombre, rol, active) VALUES ($1, $2, $3, $4, true) RETURNING id',
      [TEST_EMAIL_B, hash, 'Test B', 'admin'],
    );
    TEST_USER_B_ID = rowsB[0].id;

    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    SID_A = await loginAndGetSid(TEST_EMAIL_A, TEST_PASSWORD);
    SID_B = await loginAndGetSid(TEST_EMAIL_B, TEST_PASSWORD);
  });

  after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
    await pool.query(`DELETE FROM products WHERE sku LIKE '${SKU_PREFIX}%'`);
    await pool.query(
      "DELETE FROM audit_log WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'test-cat-%@test.local')",
    );
    await pool.query(
      "DELETE FROM users WHERE email LIKE 'test-cat-%@test.local'",
    );
    await pool.end();
  });
}

const loginAndGetSid = async (email, password) => {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const setCookie = res.headers.get('set-cookie');
  if (!setCookie) throw new Error('login failed - no cookie');
  const match = setCookie.match(/sid=([^;]+)/);
  return match ? match[1] : null;
};

const api = async (method, path, body, sid) => {
  const headers = { 'Content-Type': 'application/json' };
  if (sid) headers.Cookie = `sid=${sid}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, body: json, raw: text };
};

t('POST /api/catalog/products sin auth → 401', async () => {
  const res = await api('POST', '/api/catalog/products', {
    sku: `${SKU_PREFIX}-X`,
    name: 'X',
    base_unit: 'unidad',
  });
  assert.equal(res.status, 401);
});

t('POST /products happy → 201 + product creado', async () => {
  const res = await api(
    'POST',
    '/api/catalog/products',
    {
      sku: `${SKU_PREFIX}-001`,
      barcode: `BC-${SKU_PREFIX}-001`,
      name: 'Producto Test 1',
      base_unit: 'unidad',
      category: 'Cat1',
    },
    SID_A,
  );
  assert.equal(res.status, 201);
  assert.equal(res.body.product.sku, `${SKU_PREFIX}-001`);
  assert.equal(res.body.product.version, 1);
  assert.equal(res.body.product.active, true);
});

t('POST /products con SKU duplicado → 409 DUPLICATE_SKU', async () => {
  const res = await api(
    'POST',
    '/api/catalog/products',
    {
      sku: `${SKU_PREFIX}-001`,
      name: 'Otro',
      base_unit: 'unidad',
    },
    SID_A,
  );
  assert.equal(res.status, 409);
  assert.equal(res.body.code, 'DUPLICATE_SKU');
});

t('POST /products con barcode duplicado → 409 DUPLICATE_BARCODE', async () => {
  const res = await api(
    'POST',
    '/api/catalog/products',
    {
      sku: `${SKU_PREFIX}-002`,
      barcode: `BC-${SKU_PREFIX}-001`,
      name: 'Otro',
      base_unit: 'unidad',
    },
    SID_A,
  );
  assert.equal(res.status, 409);
  assert.equal(res.body.code, 'DUPLICATE_BARCODE');
});

t('POST /products sin campos obligatorios → 422', async () => {
  const res = await api('POST', '/api/catalog/products', {}, SID_A);
  assert.equal(res.status, 422);
  assert.equal(res.body.code, 'VALIDATION_FAILED');
  assert.ok(Array.isArray(res.body.fields));
  assert.equal(res.body.fields.length, 3);
});

t('GET /products lista los productos activos', async () => {
  const res = await api(
    'GET',
    `/api/catalog/products?search=${SKU_PREFIX}`,
    null,
    SID_A,
  );
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.data));
  assert.ok(res.body.data.length >= 1);
  assert.ok(res.body.meta);
  assert.ok(res.body.meta.total >= 1);
});

let productId1;

t('GET /products/:id devuelve el producto creado', async () => {
  const list = await api(
    'GET',
    `/api/catalog/products?search=${SKU_PREFIX}-001`,
    null,
    SID_A,
  );
  productId1 = list.body.data[0].id;
  const res = await api(
    'GET',
    `/api/catalog/products/${productId1}`,
    null,
    SID_A,
  );
  assert.equal(res.status, 200);
  assert.equal(res.body.product.id, productId1);
});

t('GET /products/:id inexistente → 404', async () => {
  const res = await api('GET', '/api/catalog/products/999999999', null, SID_A);
  assert.equal(res.status, 404);
  assert.equal(res.body.code, 'PRODUCT_NOT_FOUND');
});

t(
  'PATCH /products/:id con version incorrecta → 409 CONCURRENT_EDIT',
  async () => {
    const res = await api(
      'PATCH',
      `/api/catalog/products/${productId1}`,
      { version: 99, name: 'Renombrado' },
      SID_A,
    );
    assert.equal(res.status, 409);
    assert.equal(res.body.code, 'CONCURRENT_EDIT');
  },
);

t('PATCH /products/:id happy → 200 y version incrementa', async () => {
  const res = await api(
    'PATCH',
    `/api/catalog/products/${productId1}`,
    { version: 1, name: 'Producto Renombrado' },
    SID_A,
  );
  assert.equal(res.status, 200);
  assert.equal(res.body.product.name, 'Producto Renombrado');
  assert.equal(res.body.product.version, 2);
});

t('Lock: acquire por User A → 200 granted=true', async () => {
  const res = await api(
    'POST',
    `/api/catalog/products/${productId1}/lock`,
    {},
    SID_A,
  );
  assert.equal(res.status, 200);
  assert.equal(res.body.granted, true);
  assert.ok(res.body.expires_at);
});

t(
  'Lock: acquire por User B → 423 PRODUCT_LOCKED con info del holder',
  async () => {
    const res = await api(
      'POST',
      `/api/catalog/products/${productId1}/lock`,
      {},
      SID_B,
    );
    assert.equal(res.status, 423);
    assert.equal(res.body.code, 'PRODUCT_LOCKED');
    assert.equal(res.body.details.holder.email, TEST_EMAIL_A);
  },
);

t('Lock: release por User B (no holder) → 403 NOT_LOCK_HOLDER', async () => {
  const res = await api(
    'DELETE',
    `/api/catalog/products/${productId1}/lock`,
    null,
    SID_B,
  );
  assert.equal(res.status, 403);
  assert.equal(res.body.code, 'NOT_LOCK_HOLDER');
});

t('Lock: release por User A (holder) → 204', async () => {
  const res = await api(
    'DELETE',
    `/api/catalog/products/${productId1}/lock`,
    null,
    SID_A,
  );
  assert.equal(res.status, 204);
});

t('Presentations: create happy → 201', async () => {
  const res = await api(
    'POST',
    `/api/catalog/products/${productId1}/presentations`,
    { name: 'Caja x 12', factor: 12 },
    SID_A,
  );
  assert.equal(res.status, 201);
  assert.equal(res.body.presentation.name, 'Caja x 12');
  assert.equal(res.body.presentation.factor, 12);
});

t('Presentations: create duplicado name → 409', async () => {
  const res = await api(
    'POST',
    `/api/catalog/products/${productId1}/presentations`,
    { name: 'Caja x 12', factor: 24 },
    SID_A,
  );
  assert.equal(res.status, 409);
  assert.equal(res.body.code, 'DUPLICATE_PRESENTATION_NAME');
});

t('Presentations: create factor 0 → 422', async () => {
  const res = await api(
    'POST',
    `/api/catalog/products/${productId1}/presentations`,
    { name: 'Bulto', factor: 0 },
    SID_A,
  );
  assert.equal(res.status, 422);
  assert.equal(res.body.code, 'VALIDATION_FAILED');
});

t('Presentations: list → 200 con las presentaciones', async () => {
  const res = await api(
    'GET',
    `/api/catalog/products/${productId1}/presentations`,
    null,
    SID_A,
  );
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.presentations));
  assert.ok(res.body.presentations.length >= 1);
});

let presentationId;

t('Presentations: update happy → 200', async () => {
  const list = await api(
    'GET',
    `/api/catalog/products/${productId1}/presentations`,
    null,
    SID_A,
  );
  presentationId = list.body.presentations[0].id;
  const res = await api(
    'PATCH',
    `/api/catalog/products/${productId1}/presentations/${presentationId}`,
    { factor: 15 },
    SID_A,
  );
  assert.equal(res.status, 200);
  assert.equal(res.body.presentation.factor, 15);
});

t('Presentations: delete → 204', async () => {
  const res = await api(
    'DELETE',
    `/api/catalog/products/${productId1}/presentations/${presentationId}`,
    null,
    SID_A,
  );
  assert.equal(res.status, 204);
});

t('DELETE /products/:id → 204 (soft delete)', async () => {
  const res = await api(
    'DELETE',
    `/api/catalog/products/${productId1}`,
    null,
    SID_A,
  );
  assert.equal(res.status, 204);

  const get = await api(
    'GET',
    `/api/catalog/products/${productId1}`,
    null,
    SID_A,
  );
  assert.equal(get.status, 200);
  assert.equal(get.body.product.active, false);

  const list = await api(
    'GET',
    `/api/catalog/products?search=${SKU_PREFIX}-001`,
    null,
    SID_A,
  );
  assert.equal(list.body.data.length, 0);

  const listInc = await api(
    'GET',
    `/api/catalog/products?search=${SKU_PREFIX}-001&includeInactive=true`,
    null,
    SID_A,
  );
  assert.equal(listInc.body.data.length, 1);
});
