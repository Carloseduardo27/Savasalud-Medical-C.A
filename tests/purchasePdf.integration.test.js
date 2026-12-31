/**
 * @file /tests/purchasePdf.integration.test.js
 * @description Tests de integración del endpoint PDF de compra.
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
let PRODUCT_ID;
let PURCHASE_ID;

if (RUN) {
  const serverModule = await import('../src/server.js');
  app = serverModule.default;
  const dbModule = await import('../src/config/db.js');
  pool = dbModule.pool;

  before(async () => {
    const runId = crypto.randomUUID().slice(0, 8);
    TEST_EMAIL = `test-pdf-${runId}@test.local`;
    const hash = await bcrypt.hash('TestPass123', 4);
    await pool.query(
      'INSERT INTO users (email, password_hash, nombre, rol, active) VALUES ($1, $2, $3, $4, true)',
      [TEST_EMAIL, hash, 'Test PDF', 'admin'],
    );

    const { rows: prodRows } = await pool.query(
      `INSERT INTO products (sku, name, base_unit, active)
       VALUES ($1, $2, 'unidad', true) RETURNING id`,
      [`PDF-${runId}`, `Prod PDF ${runId}`],
    );
    PRODUCT_ID = prodRows[0].id;

    await pool.query(
      `INSERT INTO product_presentations (product_id, name, factor)
       VALUES ($1, 'caja', 12)`,
      [PRODUCT_ID],
    );

    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    // login
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: TEST_EMAIL, password: 'TestPass123' }),
    });
    const setCookie = loginRes.headers.get('set-cookie');
    SID = setCookie.match(/sid=([^;]+)/)[1];

    // crear compra
    const pRes = await fetch(`${baseUrl}/api/purchases`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: `sid=${SID}` },
      body: JSON.stringify({
        supplier_legal_name: 'Proveedor PDF C.A.',
        supplier_rif: 'J-12345678-9',
        invoice_number: `PDF-${runId}`,
        control_number: '00-12345678',
        issue_date: '2025-01-15',
        items: [
          {
            product_id: PRODUCT_ID,
            presentation: 'caja',
            qty_presentation: 2,
            unit_cost: 15.5,
            iva_rate: 16,
          },
        ],
        freight_cost: 10,
        metadata: [{ key: 'Guía Despacho', value: 'G-PDF-TEST' }],
      }),
    });
    const pBody = await pRes.json();
    PURCHASE_ID = pBody.purchase?.id;
    if (!PURCHASE_ID) {
      throw new Error(
        `Failed to create purchase for PDF test: ${pRes.status} ${JSON.stringify(pBody)}`,
      );
    }
  });

  after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
    const ids = `SELECT id FROM purchases WHERE invoice_number LIKE 'PDF-%'`;
    const itemIds = `SELECT id FROM purchase_items WHERE purchase_id IN (${ids})`;
    await pool.query(
      `DELETE FROM movements WHERE reference_type='purchase' AND reference_id IN (${ids})`,
    );
    await pool.query(
      `DELETE FROM stock_lots WHERE purchase_item_id IN (${itemIds})`,
    );
    await pool.query(
      `DELETE FROM purchase_metadata WHERE purchase_id IN (${ids})`,
    );
    await pool.query(
      `DELETE FROM purchase_items WHERE purchase_id IN (${ids})`,
    );
    await pool.query(`DELETE FROM purchases WHERE invoice_number LIKE 'PDF-%'`);
    await pool.query(
      `DELETE FROM product_presentations WHERE product_id = $1`,
      [PRODUCT_ID],
    );
    await pool.query('DELETE FROM products WHERE id = $1', [PRODUCT_ID]);
    await pool.query(
      'DELETE FROM audit_log WHERE user_id IN (SELECT id FROM users WHERE email = $1)',
      [TEST_EMAIL],
    );
    await pool.query('DELETE FROM users WHERE email = $1', [TEST_EMAIL]);
    await pool.end();
  });
}

const getPdf = (path, sid) =>
  fetch(`${baseUrl}${path}`, {
    headers: sid ? { Cookie: `sid=${sid}` } : {},
  });

t('GET /purchases/:id/pdf sin auth → 401', async () => {
  const res = await getPdf(`/api/purchases/${PURCHASE_ID}/pdf`, null);
  assert.equal(res.status, 401);
});

t('GET /purchases/:id/pdf happy → 200 + PDF válido', async () => {
  const res = await getPdf(`/api/purchases/${PURCHASE_ID}/pdf`, SID);
  assert.equal(res.status, 200);

  // Content-Type correcto
  assert.ok(
    res.headers.get('content-type')?.includes('application/pdf'),
    'Content-Type debe ser application/pdf',
  );

  // Content-Disposition con filename
  const cd = res.headers.get('content-disposition') || '';
  assert.ok(
    cd.includes(`compra-${PURCHASE_ID}.pdf`),
    `Content-Disposition debe incluir filename, fue: ${cd}`,
  );

  // Contenido: PDF empieza con %PDF-
  const buf = Buffer.from(await res.arrayBuffer());
  assert.ok(buf.length > 1000, 'PDF debe pesar > 1KB');
  const header = buf.slice(0, 5).toString('ascii');
  assert.equal(header, '%PDF-', 'El archivo debe empezar con %PDF-');

  // Contiene el marcador de fin de PDF
  const tail = buf.slice(-6).toString('ascii');
  assert.ok(tail.includes('EOF'), 'Debe terminar con %%EOF');
});

t('GET /purchases/:id/pdf inexistente → 404', async () => {
  const res = await getPdf('/api/purchases/999999999/pdf', SID);
  assert.equal(res.status, 404);
});
