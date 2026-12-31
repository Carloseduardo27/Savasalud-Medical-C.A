/**
 * @file /tests/supplierCustomer.integration.test.js
 * @description Tests de integración HTTP de suppliers y customers.
 * Opt-in con RUN_INTEGRATION_TESTS=1.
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
let TEST_EMAIL;
let TEST_PASSWORD;
let SID;
let RUN_ID;
let SUPPLIER_NAME_PREFIX;
let CUSTOMER_NAME_PREFIX;

if (RUN) {
  const serverModule = await import('../src/server.js');
  app = serverModule.default;
  const dbModule = await import('../src/config/db.js');
  pool = dbModule.pool;

  before(async () => {
    RUN_ID = crypto.randomUUID().slice(0, 8);
    SUPPLIER_NAME_PREFIX = `TEST-SUP-${RUN_ID}`;
    CUSTOMER_NAME_PREFIX = `TEST-CUST-${RUN_ID}`;
    TEST_EMAIL = `test-sc-${RUN_ID}@test.local`;
    TEST_PASSWORD = 'TestPass123';
    const hash = await bcrypt.hash(TEST_PASSWORD, 4);

    await pool.query(
      'INSERT INTO users (email, password_hash, nombre, rol, active) VALUES ($1, $2, $3, $4, true)',
      [TEST_EMAIL, hash, 'Test SC', 'admin'],
    );

    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    SID = await loginAndGetSid(TEST_EMAIL, TEST_PASSWORD);
  });

  after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
    await pool.query(
      `DELETE FROM suppliers WHERE legal_name LIKE '${SUPPLIER_NAME_PREFIX}%'`,
    );
    await pool.query(
      `DELETE FROM customers WHERE name LIKE '${CUSTOMER_NAME_PREFIX}%'`,
    );
    await pool.query(
      "DELETE FROM audit_log WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'test-sc-%@test.local')",
    );
    await pool.query(
      "DELETE FROM users WHERE email LIKE 'test-sc-%@test.local'",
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

const randomRif = () => {
  const digits = Array.from({ length: 8 }, () =>
    Math.floor(Math.random() * 10),
  ).join('');
  const check = Math.floor(Math.random() * 10);
  return `J-${digits}-${check}`;
};

// --- Suppliers ---

t('POST /suppliers sin auth → 401', async () => {
  const res = await api('POST', '/api/catalog/suppliers', {
    legal_name: 'No Auth',
    rif: randomRif(),
  });
  assert.equal(res.status, 401);
});

let supplierId;

t('POST /suppliers happy → 201', async () => {
  const res = await api(
    'POST',
    '/api/catalog/suppliers',
    {
      legal_name: `${SUPPLIER_NAME_PREFIX}-1`,
      rif: randomRif(),
      email: 'proveedor@ejemplo.com',
      phone: '+58-414-1234567',
      contact_name: 'Juan',
      address: 'Av. Principal',
    },
    SID,
  );
  assert.equal(res.status, 201);
  assert.equal(res.body.supplier.legal_name, `${SUPPLIER_NAME_PREFIX}-1`);
  assert.equal(res.body.supplier.active, true);
  supplierId = res.body.supplier.id;
});

t('POST /suppliers con RIF duplicado → 409 DUPLICATE_RIF', async () => {
  const sharedRif = randomRif();
  const first = await api(
    'POST',
    '/api/catalog/suppliers',
    { legal_name: `${SUPPLIER_NAME_PREFIX}-2a`, rif: sharedRif },
    SID,
  );
  assert.equal(first.status, 201);

  const second = await api(
    'POST',
    '/api/catalog/suppliers',
    { legal_name: `${SUPPLIER_NAME_PREFIX}-2b`, rif: sharedRif },
    SID,
  );
  assert.equal(second.status, 409);
  assert.equal(second.body.code, 'DUPLICATE_RIF');
});

t('POST /suppliers con RIF inválido → 422', async () => {
  const res = await api(
    'POST',
    '/api/catalog/suppliers',
    { legal_name: `${SUPPLIER_NAME_PREFIX}-3`, rif: 'INVALID' },
    SID,
  );
  assert.equal(res.status, 422);
  assert.equal(res.body.code, 'VALIDATION_FAILED');
});

t('POST /suppliers sin legal_name → 422', async () => {
  const res = await api(
    'POST',
    '/api/catalog/suppliers',
    { rif: randomRif() },
    SID,
  );
  assert.equal(res.status, 422);
  assert.equal(res.body.code, 'VALIDATION_FAILED');
});

t('GET /suppliers lista proveedores', async () => {
  const res = await api(
    'GET',
    `/api/catalog/suppliers?search=${SUPPLIER_NAME_PREFIX}`,
    null,
    SID,
  );
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.data));
  assert.ok(res.body.data.length >= 1);
  assert.ok(res.body.meta);
});

t('GET /suppliers/:id devuelve el proveedor', async () => {
  const res = await api(
    'GET',
    `/api/catalog/suppliers/${supplierId}`,
    null,
    SID,
  );
  assert.equal(res.status, 200);
  assert.equal(res.body.supplier.id, supplierId);
});

t('GET /suppliers/:id inexistente → 404', async () => {
  const res = await api('GET', '/api/catalog/suppliers/999999999', null, SID);
  assert.equal(res.status, 404);
  assert.equal(res.body.code, 'SUPPLIER_NOT_FOUND');
});

t('PATCH /suppliers/:id happy → 200', async () => {
  const res = await api(
    'PATCH',
    `/api/catalog/suppliers/${supplierId}`,
    { contact_name: 'María Actualizada', phone: '+58-414-9999999' },
    SID,
  );
  assert.equal(res.status, 200);
  assert.equal(res.body.supplier.contact_name, 'María Actualizada');
  assert.equal(res.body.supplier.phone, '+58-414-9999999');
});

t('DELETE /suppliers/:id → 204 soft delete', async () => {
  const res = await api(
    'DELETE',
    `/api/catalog/suppliers/${supplierId}`,
    null,
    SID,
  );
  assert.equal(res.status, 204);

  const get = await api(
    'GET',
    `/api/catalog/suppliers/${supplierId}`,
    null,
    SID,
  );
  assert.equal(get.status, 200);
  assert.equal(get.body.supplier.active, false);
});

// --- Customers ---

t('POST /customers sin auth → 401', async () => {
  const res = await api('POST', '/api/catalog/customers', {
    name: 'No Auth Customer',
  });
  assert.equal(res.status, 401);
});

let customerIdSinRif;
let customerIdConRif;

t('POST /customers happy sin RIF → 201', async () => {
  const res = await api(
    'POST',
    '/api/catalog/customers',
    {
      name: `${CUSTOMER_NAME_PREFIX}-SinRIF`,
      phone: '+58-414-1111111',
    },
    SID,
  );
  assert.equal(res.status, 201);
  assert.equal(res.body.customer.name, `${CUSTOMER_NAME_PREFIX}-SinRIF`);
  assert.equal(res.body.customer.rif, null);
  customerIdSinRif = res.body.customer.id;
});

t('POST /customers happy con RIF → 201', async () => {
  const rif = randomRif();
  const res = await api(
    'POST',
    '/api/catalog/customers',
    {
      name: `${CUSTOMER_NAME_PREFIX}-ConRIF`,
      rif,
      email: 'cliente@ejemplo.com',
    },
    SID,
  );
  assert.equal(res.status, 201);
  assert.equal(res.body.customer.rif, rif);
  customerIdConRif = res.body.customer.id;
});

t('POST /customers con RIF inválido → 422', async () => {
  const res = await api(
    'POST',
    '/api/catalog/customers',
    { name: `${CUSTOMER_NAME_PREFIX}-InvalidRIF`, rif: 'BAD' },
    SID,
  );
  assert.equal(res.status, 422);
  assert.equal(res.body.code, 'VALIDATION_FAILED');
});

t(
  'POST /customers con RIF duplicado → 201 (customers.rif no es único)',
  async () => {
    const sharedRif = randomRif();
    const first = await api(
      'POST',
      '/api/catalog/customers',
      { name: `${CUSTOMER_NAME_PREFIX}-Dup1`, rif: sharedRif },
      SID,
    );
    assert.equal(first.status, 201);

    const second = await api(
      'POST',
      '/api/catalog/customers',
      { name: `${CUSTOMER_NAME_PREFIX}-Dup2`, rif: sharedRif },
      SID,
    );
    assert.equal(second.status, 201);
  },
);

t('GET /customers lista clientes', async () => {
  const res = await api(
    'GET',
    `/api/catalog/customers?search=${CUSTOMER_NAME_PREFIX}`,
    null,
    SID,
  );
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.data));
  assert.ok(res.body.data.length >= 1);
});

t('GET /customers/:id → 200', async () => {
  const res = await api(
    'GET',
    `/api/catalog/customers/${customerIdSinRif}`,
    null,
    SID,
  );
  assert.equal(res.status, 200);
  assert.equal(res.body.customer.id, customerIdSinRif);
});

t('PATCH /customers/:id happy → 200', async () => {
  const res = await api(
    'PATCH',
    `/api/catalog/customers/${customerIdConRif}`,
    { phone: '+58-414-2222222' },
    SID,
  );
  assert.equal(res.status, 200);
  assert.equal(res.body.customer.phone, '+58-414-2222222');
});

t('DELETE /customers/:id → 204 soft delete', async () => {
  const res = await api(
    'DELETE',
    `/api/catalog/customers/${customerIdSinRif}`,
    null,
    SID,
  );
  assert.equal(res.status, 204);

  const get = await api(
    'GET',
    `/api/catalog/customers/${customerIdSinRif}`,
    null,
    SID,
  );
  assert.equal(get.status, 200);
  assert.equal(get.body.customer.active, false);
});
