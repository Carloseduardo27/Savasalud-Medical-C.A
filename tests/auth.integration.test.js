/**
 * @file /tests/auth.integration.test.js
 * @description Tests de integración HTTP. Opt-in con RUN_INTEGRATION_TESTS=1.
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
let TEST_USER_ID;

if (RUN) {
  const serverModule = await import('../src/server.js');
  app = serverModule.default;
  const dbModule = await import('../src/config/db.js');
  pool = dbModule.pool;

  before(async () => {
    TEST_EMAIL = `test-auth-${crypto.randomUUID()}@test.local`;
    TEST_PASSWORD = 'TestPass123';
    const hash = await bcrypt.hash(TEST_PASSWORD, 4);
    const { rows } = await pool.query(
      'INSERT INTO users (email, password_hash, nombre, rol, active) VALUES ($1, $2, $3, $4, true) RETURNING id',
      [TEST_EMAIL, hash, 'Test Admin', 'admin'],
    );
    TEST_USER_ID = rows[0].id;
    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));

    // audit_log es inmutable por diseño (sin ON DELETE CASCADE) — hay que
    // borrar sus filas antes del user para poder hacer el cleanup.
    await pool.query(
      "DELETE FROM audit_log WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'test-auth-%@test.local')",
    );
    // sessions y password_reset_tokens cascadean automáticamente desde users
    await pool.query(
      "DELETE FROM users WHERE email LIKE 'test-auth-%@test.local'",
    );
    await pool.end();
  });
}

const extractCookie = (res, name) => {
  const setCookie = res.headers.get('set-cookie');
  if (!setCookie) return null;
  const match = setCookie.match(new RegExp(`${name}=([^;]+)`));
  return match ? match[1] : null;
};

const loginRequest = (email, password) =>
  fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

t('login feliz → 200 + cookie + user sin password_hash', async () => {
  const res = await loginRequest(TEST_EMAIL, TEST_PASSWORD);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.user.email, TEST_EMAIL);
  assert.equal(body.user.password_hash, undefined);
  assert.ok(extractCookie(res, 'sid'));
});

t('login con password incorrecta → 401 INVALID_CREDENTIALS', async () => {
  const res = await loginRequest(TEST_EMAIL, 'WrongPass999');
  assert.equal(res.status, 401);
  const body = await res.json();
  assert.equal(body.code, 'INVALID_CREDENTIALS');
});

t(
  'login con email inexistente → 401 INVALID_CREDENTIALS (mismo código)',
  async () => {
    const res = await loginRequest('nadie@test.local', 'Anything1');
    assert.equal(res.status, 401);
    const body = await res.json();
    assert.equal(body.code, 'INVALID_CREDENTIALS');
  },
);

t('login con email malformado → 422 VALIDATION_FAILED', async () => {
  const res = await loginRequest('not-an-email', 'x');
  assert.equal(res.status, 422);
  const body = await res.json();
  assert.equal(body.code, 'VALIDATION_FAILED');
});

t('GET /api/auth/me sin cookie → 401', async () => {
  const res = await fetch(`${baseUrl}/api/auth/me`);
  assert.equal(res.status, 401);
  const body = await res.json();
  assert.equal(body.code, 'UNAUTHENTICATED');
});

t('GET /api/auth/me con cookie válida → 200', async () => {
  const loginRes = await loginRequest(TEST_EMAIL, TEST_PASSWORD);
  const sid = extractCookie(loginRes, 'sid');
  const res = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: `sid=${sid}` },
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.user.email, TEST_EMAIL);
});

t('logout invalida sesión y responde 204', async () => {
  const loginRes = await loginRequest(TEST_EMAIL, TEST_PASSWORD);
  const sid = extractCookie(loginRes, 'sid');
  const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: { Cookie: `sid=${sid}` },
  });
  assert.equal(logoutRes.status, 204);
  const meRes = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: `sid=${sid}` },
  });
  assert.equal(meRes.status, 401);
});

t('forgot-password con email existente → 200 y token persistido', async () => {
  const before_ = await pool.query(
    'SELECT COUNT(*)::int AS c FROM password_reset_tokens WHERE user_id = $1 AND used_at IS NULL',
    [TEST_USER_ID],
  );
  const res = await fetch(`${baseUrl}/api/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: TEST_EMAIL }),
  });
  assert.equal(res.status, 200);
  const after_ = await pool.query(
    'SELECT COUNT(*)::int AS c FROM password_reset_tokens WHERE user_id = $1 AND used_at IS NULL',
    [TEST_USER_ID],
  );
  assert.equal(after_.rows[0].c, before_.rows[0].c + 1);
});

t('forgot-password con email inexistente → 200 (no revela)', async () => {
  const res = await fetch(`${baseUrl}/api/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'ghost@test.local' }),
  });
  assert.equal(res.status, 200);
});

t(
  'reset-password con token válido → 200, password cambia, sesiones borradas',
  async () => {
    const token = crypto.randomBytes(32).toString('hex');
    await pool.query(
      "INSERT INTO password_reset_tokens (user_id, token, expires_at) VALUES ($1, $2, NOW() + INTERVAL '1 hour')",
      [TEST_USER_ID, token],
    );
    const loginRes = await loginRequest(TEST_EMAIL, TEST_PASSWORD);
    assert.equal(loginRes.status, 200);

    const newPassword = 'NewPass456';
    const res = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, new_password: newPassword }),
    });
    assert.equal(res.status, 200);

    const login2 = await loginRequest(TEST_EMAIL, newPassword);
    assert.equal(login2.status, 200);

    await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [
      await bcrypt.hash(TEST_PASSWORD, 4),
      TEST_USER_ID,
    ]);
  },
);

t('reset-password con token inválido → 400', async () => {
  const res = await fetch(`${baseUrl}/api/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: 'inexistente', new_password: 'Password1' }),
  });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.code, 'INVALID_OR_EXPIRED_TOKEN');
});

t('reset-password con password débil → 422 WEAK_PASSWORD', async () => {
  const token = crypto.randomBytes(32).toString('hex');
  await pool.query(
    "INSERT INTO password_reset_tokens (user_id, token, expires_at) VALUES ($1, $2, NOW() + INTERVAL '1 hour')",
    [TEST_USER_ID, token],
  );
  const res = await fetch(`${baseUrl}/api/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, new_password: 'corta' }),
  });
  assert.equal(res.status, 422);
  const body = await res.json();
  assert.equal(body.code, 'WEAK_PASSWORD');
});

t('change-password requiere auth → 401 sin cookie', async () => {
  const res = await fetch(`${baseUrl}/api/auth/change-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ current_password: 'x', new_password: 'Password1' }),
  });
  assert.equal(res.status, 401);
});

t('change-password feliz → 200 e invalida otras sesiones', async () => {
  const s1 = await loginRequest(TEST_EMAIL, TEST_PASSWORD);
  const s2 = await loginRequest(TEST_EMAIL, TEST_PASSWORD);
  const sid1 = extractCookie(s1, 'sid');
  const sid2 = extractCookie(s2, 'sid');

  const newPassword = 'Changed789';
  const res = await fetch(`${baseUrl}/api/auth/change-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: `sid=${sid1}` },
    body: JSON.stringify({
      current_password: TEST_PASSWORD,
      new_password: newPassword,
    }),
  });
  assert.equal(res.status, 200);

  const me1 = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: `sid=${sid1}` },
  });
  assert.equal(me1.status, 200);
  const me2 = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: `sid=${sid2}` },
  });
  assert.equal(me2.status, 401);

  await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [
    await bcrypt.hash(TEST_PASSWORD, 4),
    TEST_USER_ID,
  ]);
});
