/**
 * @file /tests/purchase.integration.test.js
 * @description Tests de integración HTTP de compras (suite fiscal completa).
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
let RUN_ID;
let INVOICE_PREFIX;
let PRODUCT_ID;
let PRODUCT_SKU;
let TEST_EMAIL;

if (RUN) {
  const serverModule = await import('../src/server.js');
  app = serverModule.default;
  const dbModule = await import('../src/config/db.js');
  pool = dbModule.pool;

  before(async () => {
    RUN_ID = crypto.randomUUID().slice(0, 8);
    INVOICE_PREFIX = `TEST-INV-${RUN_ID}`;
    PRODUCT_SKU = `TEST-PUR-${RUN_ID}`;
    TEST_EMAIL = `test-pur-${RUN_ID}@test.local`;

    const hash = await bcrypt.hash('TestPass123', 4);
    await pool.query(
      'INSERT INTO users (email, password_hash, nombre, rol, active) VALUES ($1, $2, $3, $4, true)',
      [TEST_EMAIL, hash, 'Test PUR', 'admin'],
    );

    const { rows: prodRows } = await pool.query(
      `INSERT INTO products (sku, name, base_unit, active)
       VALUES ($1, $2, $3, true) RETURNING id`,
      [PRODUCT_SKU, `Producto ${RUN_ID}`, 'unidad'],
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

    SID = await loginAndGetSid(TEST_EMAIL, 'TestPass123');
  });

  after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
    const ids = `SELECT id FROM purchases WHERE invoice_number LIKE '${INVOICE_PREFIX}%'`;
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
    await pool.query(
      `DELETE FROM purchases WHERE invoice_number LIKE '${INVOICE_PREFIX}%'`,
    );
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

const loginAndGetSid = async (email, password) => {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const setCookie = res.headers.get('set-cookie');
  if (!setCookie) throw new Error('login failed');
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

const buildItem = (overrides = {}) => ({
  product_id: PRODUCT_ID,
  presentation: 'caja',
  qty_presentation: 1,
  unit_cost: 100,
  iva_rate: 0,
  ...overrides,
});

const buildPayload = (overrides = {}) => ({
  supplier_legal_name: 'Proveedor Test C.A.',
  supplier_rif: 'J-12345678-9',
  invoice_number: `${INVOICE_PREFIX}-${crypto.randomUUID().slice(0, 6)}`,
  control_number: '00-12345678',
  issue_date: '2025-01-15',
  items: [buildItem()],
  freight_cost: 0,
  ...overrides,
});

// --- POST auth ---

t('POST /purchases sin auth → 401', async () => {
  const res = await api('POST', '/api/purchases', buildPayload());
  assert.equal(res.status, 401);
});

// --- POST validación fiscal ---

t(
  'POST /purchases sin campos fiscales → 422 FISCAL_VALIDATION_FAILED',
  async () => {
    const res = await api('POST', '/api/purchases', {}, SID);
    assert.equal(res.status, 422);
    assert.equal(res.body.code, 'FISCAL_VALIDATION_FAILED');
    assert.ok(Array.isArray(res.body.fields));
    assert.equal(res.body.fields.length, 5);
  },
);

t('POST /purchases con RIF inválido → 422', async () => {
  const res = await api(
    'POST',
    '/api/purchases',
    buildPayload({ supplier_rif: 'X-INVALID' }),
    SID,
  );
  assert.equal(res.status, 422);
  assert.equal(res.body.code, 'FISCAL_VALIDATION_FAILED');
  assert.ok(res.body.fields.some((f) => f.field === 'supplier_rif'));
});

t('POST /purchases con N° Control inválido → 422', async () => {
  const res = await api(
    'POST',
    '/api/purchases',
    buildPayload({ control_number: 'BAD-CONTROL' }),
    SID,
  );
  assert.equal(res.status, 422);
  assert.equal(res.body.code, 'FISCAL_VALIDATION_FAILED');
  assert.ok(res.body.fields.some((f) => f.field === 'control_number'));
});

t('POST /purchases con issue_date inválida → 422', async () => {
  const res = await api(
    'POST',
    '/api/purchases',
    buildPayload({ issue_date: '15/01/2025' }),
    SID,
  );
  assert.equal(res.status, 422);
  assert.equal(res.body.code, 'FISCAL_VALIDATION_FAILED');
});

// --- POST validación items ---

t('POST /purchases sin items → 422', async () => {
  const res = await api(
    'POST',
    '/api/purchases',
    buildPayload({ items: [] }),
    SID,
  );
  assert.equal(res.status, 422);
  assert.equal(res.body.code, 'VALIDATION_FAILED');
});

t(
  'POST /purchases con presentation inexistente → 422 PRESENTATION_NOT_FOUND',
  async () => {
    const res = await api(
      'POST',
      '/api/purchases',
      buildPayload({
        items: [buildItem({ presentation: 'no-existe' })],
      }),
      SID,
    );
    assert.equal(res.status, 422);
    assert.equal(res.body.code, 'PRESENTATION_NOT_FOUND');
  },
);

// --- POST validación metadata ---

t('POST /purchases con metadato clave vacía → 422', async () => {
  const res = await api(
    'POST',
    '/api/purchases',
    buildPayload({ metadata: [{ key: '', value: 'x' }] }),
    SID,
  );
  assert.equal(res.status, 422);
  assert.equal(res.body.code, 'VALIDATION_FAILED');
});

t('POST /purchases con metadatos duplicados → 422', async () => {
  const res = await api(
    'POST',
    '/api/purchases',
    buildPayload({
      metadata: [
        { key: 'guia_despacho', value: 'A' },
        { key: 'guia_despacho', value: 'B' },
      ],
    }),
    SID,
  );
  assert.equal(res.status, 422);
  assert.equal(res.body.code, 'VALIDATION_FAILED');
});

// --- POST happy path ---

let happyPurchaseId;

t(
  'POST /purchases happy → 201 + stock_lots + movements + stock_balances',
  async () => {
    const res = await api(
      'POST',
      '/api/purchases',
      buildPayload({
        items: [
          {
            product_id: PRODUCT_ID,
            presentation: 'caja',
            qty_presentation: 3,
            unit_cost: 12.5,
            iva_rate: 16,
          },
        ],
        freight_cost: 25,
        metadata: [
          { key: 'Guía de Despacho', value: 'G-998877' },
          { key: 'Tasa BCV', value: '36.50' },
        ],
      }),
      SID,
    );
    assert.equal(res.status, 201);
    assert.ok(res.body.purchase);
    assert.ok(res.body.fiscal);
    assert.ok(res.body.items);
    assert.ok(res.body.metadata);
    assert.ok(res.body.lots);
    happyPurchaseId = res.body.purchase.id;

    // Cálculo verificado (Opción B, 1 item):
    //   qty_base = 3 × 12 = 36
    //   subtotal = 36 × 12.5 = 450
    //   iva = 450 × 0.16 = 72
    //   freight_share = 25 (100% al único item)
    //   costo_real_total = 450 + 72 + 25 = 547
    //   costo_real_unitario = 547 / 36 = 15.1944
    const itemsRes = await pool.query(
      'SELECT * FROM purchase_items WHERE purchase_id = $1',
      [happyPurchaseId],
    );
    assert.equal(itemsRes.rows.length, 1);
    assert.equal(Number(itemsRes.rows[0].qty_base), 36);
    assert.equal(Number(itemsRes.rows[0].subtotal_base), 450);
    assert.equal(Number(itemsRes.rows[0].iva_amount), 72);
    assert.equal(Number(itemsRes.rows[0].costo_real_unitario), 15.1944);

    // stock_lot creado
    const lotsRes = await pool.query(
      'SELECT * FROM stock_lots WHERE purchase_item_id = $1',
      [itemsRes.rows[0].id],
    );
    assert.equal(lotsRes.rows.length, 1);
    assert.equal(Number(lotsRes.rows[0].qty_initial), 36);
    assert.equal(Number(lotsRes.rows[0].qty_remaining), 36);
    assert.equal(Number(lotsRes.rows[0].unit_cost_real), 15.1944);

    // movement creado
    const movRes = await pool.query(
      "SELECT * FROM movements WHERE reference_type='purchase' AND reference_id = $1",
      [happyPurchaseId],
    );
    assert.equal(movRes.rows.length, 1);
    assert.equal(movRes.rows[0].tipo, 'compra');
    assert.equal(Number(movRes.rows[0].qty_base), 36);

    // metadata normalizada + insertada
    const metaRes = await pool.query(
      'SELECT meta_key, meta_value FROM purchase_metadata WHERE purchase_id = $1 ORDER BY id',
      [happyPurchaseId],
    );
    assert.equal(metaRes.rows.length, 2);
    assert.equal(metaRes.rows[0].meta_key, 'guia_de_despacho');
    assert.equal(metaRes.rows[1].meta_key, 'tasa_bcv');
  },
);

// --- POST duplicado ---

t(
  'POST /purchases duplicada (mismo RIF+factura) → 409 DUPLICATE_INVOICE',
  async () => {
    const sharedInvoice = `${INVOICE_PREFIX}-DUP`;
    const base = buildPayload({ invoice_number: sharedInvoice });

    const first = await api('POST', '/api/purchases', base, SID);
    assert.equal(first.status, 201);

    const second = await api('POST', '/api/purchases', base, SID);
    assert.equal(second.status, 409);
    assert.equal(second.body.code, 'DUPLICATE_INVOICE');
  },
);

// --- POST concurrencia ---

t(
  'POST /purchases concurrencia (2 mismo RIF+factura) → 1 ok, 1 409',
  async () => {
    const sharedInvoice = `${INVOICE_PREFIX}-CONCUR`;
    const payload = buildPayload({ invoice_number: sharedInvoice });

    const [r1, r2] = await Promise.all([
      api('POST', '/api/purchases', payload, SID),
      api('POST', '/api/purchases', payload, SID),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [201, 409]);

    const failed = r1.status === 409 ? r1 : r2;
    assert.equal(failed.body.code, 'DUPLICATE_INVOICE');
  },
);

// --- POST flete prorrateado (Opción B) ---

t(
  'POST /purchases 2 items → flete prorrateado por valor (Opción B)',
  async () => {
    // item1: 1 caja (12 units) × 25 = 300 (subtotal 300)
    // item2: 2 cajas (24 units) × 20 = 480 (subtotal 480)
    // total_subtotal = 780
    // freight = 78
    // freight_1 = 78 × 300/780 = 30
    // freight_2 = 78 - 30 = 48
    // costo_real_1 = (300 + 0 + 30) / 12 = 27.5
    // costo_real_2 = (480 + 0 + 48) / 24 = 22
    const res = await api(
      'POST',
      '/api/purchases',
      buildPayload({
        items: [
          {
            product_id: PRODUCT_ID,
            presentation: 'caja',
            qty_presentation: 1,
            unit_cost: 25,
            iva_rate: 0,
          },
          {
            product_id: PRODUCT_ID,
            presentation: 'caja',
            qty_presentation: 2,
            unit_cost: 20,
            iva_rate: 0,
          },
        ],
        freight_cost: 78,
      }),
      SID,
    );
    assert.equal(res.status, 201);

    const items = await pool.query(
      'SELECT * FROM purchase_items WHERE purchase_id = $1 ORDER BY id',
      [res.body.purchase.id],
    );
    assert.equal(items.rows.length, 2);
    assert.equal(Number(items.rows[0].costo_real_unitario), 27.5);
    assert.equal(Number(items.rows[1].costo_real_unitario), 22);
  },
);

// --- Trigger de inmutabilidad fiscal ---

t('Trigger inmutabilidad: UPDATE supplier_rif falla', async () => {
  assert.ok(happyPurchaseId);
  await assert.rejects(
    () =>
      pool.query(
        `UPDATE purchases SET supplier_rif = 'J-99999999-9' WHERE id = $1`,
        [happyPurchaseId],
      ),
    /Campos fiscales son inmutables tras el registro/,
  );
});

// --- GET ---

t('GET /purchases sin auth → 401', async () => {
  const res = await api('GET', '/api/purchases');
  assert.equal(res.status, 401);
});

t('GET /purchases listado con filtros', async () => {
  const res = await api(
    'GET',
    `/api/purchases?supplier_rif=J-12345678-9&page=1&limit=10`,
    null,
    SID,
  );
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.data));
  assert.ok(res.body.meta);
  assert.equal(res.body.meta.page, 1);
  assert.equal(res.body.meta.limit, 10);
});

t('GET /purchases/:id → 200 con 2 bloques (fiscal + metadata)', async () => {
  const res = await api('GET', `/api/purchases/${happyPurchaseId}`, null, SID);
  assert.equal(res.status, 200);
  assert.equal(res.body.purchase.id, happyPurchaseId);
  assert.equal(res.body.fiscal.supplier_rif, 'J-12345678-9');
  assert.equal(res.body.fiscal.invoice_number.startsWith(INVOICE_PREFIX), true);
  assert.equal(
    res.body.fiscal.registered_by,
    Number(res.body.purchase.created_by) || res.body.fiscal.registered_by,
  );
  assert.ok(Array.isArray(res.body.items));
  assert.equal(res.body.items.length, 1);
  assert.ok(Array.isArray(res.body.metadata));
  assert.equal(res.body.metadata.length, 2);
  assert.ok(res.body.metadata[0].key);
  assert.ok(res.body.metadata[0].value);
});

t('GET /purchases/:id inexistente → 404 PURCHASE_NOT_FOUND', async () => {
  const res = await api('GET', '/api/purchases/999999999', null, SID);
  assert.equal(res.status, 404);
  assert.equal(res.body.code, 'PURCHASE_NOT_FOUND');
});
