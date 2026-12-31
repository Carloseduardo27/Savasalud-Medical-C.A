/**
 * @file /tests/audit.integration.test.js
 * @description Tests de integración HTTP de auditoría.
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
let SID;
let TEST_EMAIL;
let TEST_USER_ID;
let RUN_ID;
let AUDIT_IDS;

if (RUN) {
  const serverModule = await import('../src/server.js');
  app = serverModule.default;
  const dbModule = await import('../src/config/db.js');
  pool = dbModule.pool;

  before(async () => {
    RUN_ID = crypto.randomUUID().slice(0, 8);
    TEST_EMAIL = `test-audit-${RUN_ID}@test.local`;

    const hash = await bcrypt.hash('TestPass123', 4);
    const u = await pool.query(
      'INSERT INTO users (email, password_hash, nombre, rol, active) VALUES ($1, $2, $3, $4, true) RETURNING id',
      [TEST_EMAIL, hash, 'Test AUDIT', 'admin'],
    );
    TEST_USER_ID = Number(u.rows[0].id);

    // Insertar 3 registros de audit_log directamente (para testear list/detail)
    const inserts = await Promise.all([
      pool.query(
        `INSERT INTO audit_log (user_id, action, entity_type, entity_id, diff, ip_address)
         VALUES ($1, 'test.action1', 'test_entity', 1, $2, '127.0.0.1') RETURNING id`,
        [TEST_USER_ID, JSON.stringify({ foo: 'bar', n: 1 })],
      ),
      pool.query(
        `INSERT INTO audit_log (user_id, action, entity_type, entity_id, diff, ip_address)
         VALUES ($1, 'test.action2', 'test_entity', 2, $2, '127.0.0.1') RETURNING id`,
        [TEST_USER_ID, JSON.stringify({ foo: 'baz', n: 2 })],
      ),
      pool.query(
        `INSERT INTO audit_log (user_id, action, entity_type, entity_id, diff, ip_address)
         VALUES ($1, 'test.action3', 'other_entity', 3, NULL, NULL) RETURNING id`,
        [TEST_USER_ID],
      ),
    ]);
    AUDIT_IDS = inserts.map((r) => Number(r.rows[0].id));

    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: TEST_EMAIL, password: 'TestPass123' }),
    });
    const setCookie = loginRes.headers.get('set-cookie');
    SID = setCookie.match(/sid=([^;]+)/)[1];
  });

  after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));

    // Cleanup audit_log de test (NOTA: audit_log en prod es inmutable,
    // pero cleanup de tests es permitido porque no hay trigger que bloquee DELETE)
    await pool.query('DELETE FROM audit_log WHERE user_id = $1', [
      TEST_USER_ID,
    ]);
    // Audit log del login
    await pool.query(
      'DELETE FROM audit_log WHERE user_id IN (SELECT id FROM users WHERE email = $1)',
      [TEST_EMAIL],
    );
    await pool.query('DELETE FROM users WHERE email = $1', [TEST_EMAIL]);
    await pool.end();
  });
}

const api = async (method, path, sid) => {
  const headers = {};
  if (sid) headers.Cookie = `sid=${sid}`;
  const res = await fetch(`${baseUrl}${path}`, { method, headers });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, body: json, raw: text };
};

// --- GET /api/audit ---

t('GET /api/audit sin auth → 401', async () => {
  const res = await api('GET', '/api/audit');
  assert.equal(res.status, 401);
});

t('GET /api/audit happy → listado paginado con user enriquecido', async () => {
  const res = await api(
    'GET',
    `/api/audit?user_id=${TEST_USER_ID}&page=1&limit=10`,
    SID,
  );
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.data));
  assert.ok(res.body.data.length >= 3);
  assert.ok(res.body.meta);
  assert.equal(res.body.meta.page, 1);
  assert.equal(res.body.meta.limit, 10);

  // Verificar que cada row trae user enriquecido
  for (const row of res.body.data) {
    assert.ok(row.user, 'row.user debe existir');
    assert.equal(row.user.email, TEST_EMAIL);
    assert.equal(row.user.nombre, 'Test AUDIT');
  }
});

t('GET /api/audit con filtro entity_type=test_entity → 2 rows', async () => {
  const res = await api(
    'GET',
    `/api/audit?user_id=${TEST_USER_ID}&entity_type=test_entity`,
    SID,
  );
  assert.equal(res.status, 200);
  assert.equal(res.body.data.length, 2);
});

t('GET /api/audit con filtro action=test.action1 → 1 row', async () => {
  const res = await api(
    'GET',
    `/api/audit?user_id=${TEST_USER_ID}&action=test.action1`,
    SID,
  );
  assert.equal(res.status, 200);
  assert.equal(res.body.data.length, 1);
  assert.equal(res.body.data[0].action, 'test.action1');
});

t('GET /api/audit con filtro entity_id=2 → 1 row', async () => {
  const res = await api(
    'GET',
    `/api/audit?user_id=${TEST_USER_ID}&entity_id=2`,
    SID,
  );
  assert.equal(res.status, 200);
  assert.equal(res.body.data.length, 1);
  assert.equal(res.body.data[0].entity_id, 2);
});

t('GET /api/audit con filtro fecha_desde futura → 0 rows', async () => {
  const future = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const res = await api(
    'GET',
    `/api/audit?user_id=${TEST_USER_ID}&fecha_desde=${future}`,
    SID,
  );
  assert.equal(res.status, 200);
  assert.equal(res.body.data.length, 0);
});

// --- GET /api/audit/:id ---

t('GET /api/audit/:id sin auth → 401', async () => {
  const res = await api('GET', `/api/audit/${AUDIT_IDS[0]}`);
  assert.equal(res.status, 401);
});

t('GET /api/audit/:id happy → detalle con diff deserializado', async () => {
  const res = await api('GET', `/api/audit/${AUDIT_IDS[0]}`, SID);
  assert.equal(res.status, 200);
  assert.ok(res.body.audit);
  assert.equal(res.body.audit.id, AUDIT_IDS[0]);
  assert.equal(res.body.audit.action, 'test.action1');
  assert.equal(res.body.audit.entity_type, 'test_entity');
  assert.equal(res.body.audit.entity_id, 1);
  assert.deepEqual(res.body.audit.diff, { foo: 'bar', n: 1 });

  // User enriquecido
  assert.ok(res.body.audit.user);
  assert.equal(res.body.audit.user.email, TEST_EMAIL);
});

t('GET /api/audit/:id con diff null → diff: null', async () => {
  const res = await api('GET', `/api/audit/${AUDIT_IDS[2]}`, SID);
  assert.equal(res.status, 200);
  assert.equal(res.body.audit.diff, null);
  assert.equal(res.body.audit.ip_address, null);
});

t('GET /api/audit/:id inexistente → 404 AUDIT_NOT_FOUND', async () => {
  const res = await api('GET', '/api/audit/999999999', SID);
  assert.equal(res.status, 404);
  assert.equal(res.body.code, 'AUDIT_NOT_FOUND');
});
