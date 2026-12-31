/**
 * @file /tests/sale.integration.test.js
 * @description Tests de integración HTTP de ventas (POST/GET).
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
let SKU_PREFIX;
let PRODUCT_ID;
let PRODUCT_ID_NO_STOCK;

if (RUN) {
  const serverModule = await import('../src/server.js');
  app = serverModule.default;
  const dbModule = await import('../src/config/db.js');
  pool = dbModule.pool;

  before(async () => {
    RUN_ID = crypto.randomUUID().slice(0, 8);
    SKU_PREFIX = `TEST-SALE-${RUN_ID}`;
    TEST_EMAIL = `test-sale-${RUN_ID}@test.local`;

    const hash = await bcrypt.hash('TestPass123', 4);
    const u = await pool.query(
      'INSERT INTO users (email, password_hash, nombre, rol, active) VALUES ($1, $2, $3, $4, true) RETURNING id',
      [TEST_EMAIL, hash, 'Test SALE', 'admin'],
    );
    TEST_USER_ID = Number(u.rows[0].id);

    // Product A: con stock via compra (lote de 20 @ $10)
    const pA = await pool.query(
      'INSERT INTO products (sku, name, base_unit, active) VALUES ($1, $2, $3, true) RETURNING id',
      [`${SKU_PREFIX}-A`, `Product SALE A ${RUN_ID}`, 'unidad'],
    );
    PRODUCT_ID = Number(pA.rows[0].id);

    await pool.query(
      `INSERT INTO product_presentations (product_id, name, factor) VALUES ($1, 'unidad', 1)`,
      [PRODUCT_ID],
    );

    // Lote de 20 @ $10
    await pool.query(
      `INSERT INTO stock_lots (product_id, warehouse_id, lot_code, qty_initial, qty_remaining, unit_cost_real, received_at)
       VALUES ($1, 1, 'LOT-INIT', 20, 20, 10, NOW())`,
      [PRODUCT_ID],
    );

    // Movement inicial (compra) para que stock_balances = 20
    await pool.query(
      `INSERT INTO movements (tipo, product_id, warehouse_id, qty_base, unit_cost, total_cost, created_by)
       VALUES ('compra', $1, 1, 20, 10, 200, $2)`,
      [PRODUCT_ID, TEST_USER_ID],
    );

    // Product B: sin stock (para tests de INSUFFICIENT_STOCK)
    const pB = await pool.query(
      'INSERT INTO products (sku, name, base_unit, active) VALUES ($1, $2, $3, true) RETURNING id',
      [`${SKU_PREFIX}-B`, `Product SALE B ${RUN_ID}`, 'unidad'],
    );
    PRODUCT_ID_NO_STOCK = Number(pB.rows[0].id);

    await pool.query(
      `INSERT INTO product_presentations (product_id, name, factor) VALUES ($1, 'unidad', 1)`,
      [PRODUCT_ID_NO_STOCK],
    );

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

    const productIds = [PRODUCT_ID, PRODUCT_ID_NO_STOCK];
    const saleIds = `SELECT id FROM sales WHERE created_by = ${TEST_USER_ID}`;

    await pool.query(
      `DELETE FROM movements WHERE product_id = ANY($1::bigint[])`,
      [productIds],
    );
    await pool.query(`DELETE FROM sale_items WHERE sale_id IN (${saleIds})`);
    await pool.query(`DELETE FROM sales WHERE created_by = $1`, [TEST_USER_ID]);
    await pool.query(
      `DELETE FROM stock_lots WHERE product_id = ANY($1::bigint[])`,
      [productIds],
    );
    await pool.query(
      `DELETE FROM product_presentations WHERE product_id = ANY($1::bigint[])`,
      [productIds],
    );
    await pool.query(`DELETE FROM products WHERE id = ANY($1::bigint[])`, [
      productIds,
    ]);
    await pool.query(
      'DELETE FROM audit_log WHERE user_id IN (SELECT id FROM users WHERE email = $1)',
      [TEST_EMAIL],
    );
    await pool.query('DELETE FROM users WHERE email = $1', [TEST_EMAIL]);
    await pool.end();
  });
}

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

const buildSalePayload = (overrides = {}) => ({
  items: [
    {
      product_id: PRODUCT_ID,
      presentation: 'unidad',
      qty_presentation: 2,
      unit_price: 25,
    },
  ],
  ...overrides,
});

// --- POST auth ---

t('POST /api/sales sin auth → 401', async () => {
  const res = await api('POST', '/api/sales', buildSalePayload());
  assert.equal(res.status, 401);
});

// --- POST validaciones ---

t('POST /api/sales sin items → 422', async () => {
  const res = await api('POST', '/api/sales', { items: [] }, SID);
  assert.equal(res.status, 422);
  assert.equal(res.body.code, 'VALIDATION_FAILED');
});

t('POST /api/sales item sin presentation → 422', async () => {
  const res = await api(
    'POST',
    '/api/sales',
    {
      items: [{ product_id: PRODUCT_ID, qty_presentation: 1, unit_price: 10 }],
    },
    SID,
  );
  assert.equal(res.status, 422);
  assert.equal(res.body.code, 'VALIDATION_FAILED');
});

t('POST /api/sales item sin unit_price → 422', async () => {
  const res = await api(
    'POST',
    '/api/sales',
    {
      items: [
        {
          product_id: PRODUCT_ID,
          presentation: 'unidad',
          qty_presentation: 1,
        },
      ],
    },
    SID,
  );
  assert.equal(res.status, 422);
  assert.equal(res.body.code, 'VALIDATION_FAILED');
});

t(
  'POST /api/sales presentation inexistente → 422 PRESENTATION_NOT_FOUND',
  async () => {
    const res = await api(
      'POST',
      '/api/sales',
      {
        items: [
          {
            product_id: PRODUCT_ID,
            presentation: 'no-existe',
            qty_presentation: 1,
            unit_price: 10,
          },
        ],
      },
      SID,
    );
    assert.equal(res.status, 422);
    assert.equal(res.body.code, 'PRESENTATION_NOT_FOUND');
  },
);

t('POST /api/sales product inexistente → 404 PRODUCT_NOT_FOUND', async () => {
  const res = await api(
    'POST',
    '/api/sales',
    {
      items: [
        {
          product_id: 999999999,
          presentation: 'unidad',
          qty_presentation: 1,
          unit_price: 10,
        },
      ],
    },
    SID,
  );
  assert.equal(res.status, 404);
  assert.equal(res.body.code, 'PRODUCT_NOT_FOUND');
});

// --- POST INSUFFICIENT_STOCK ---

t('POST /api/sales sin stock → 409 INSUFFICIENT_STOCK', async () => {
  const res = await api(
    'POST',
    '/api/sales',
    {
      items: [
        {
          product_id: PRODUCT_ID_NO_STOCK,
          presentation: 'unidad',
          qty_presentation: 1,
          unit_price: 10,
        },
      ],
    },
    SID,
  );
  assert.equal(res.status, 409);
  assert.equal(res.body.code, 'INSUFFICIENT_STOCK');
  assert.equal(res.body.details.available, 0);
  assert.equal(res.body.details.requested, 1);
});

// --- POST happy ---

let saleId1;

t('POST /api/sales happy → 201 + stock decrementado + FIFO', async () => {
  const res = await api('POST', '/api/sales', buildSalePayload(), SID);
  assert.equal(res.status, 201);
  assert.ok(res.body.sale);
  assert.ok(res.body.items);

  saleId1 = res.body.sale.id;

  // Verificar totales: qty=2, price=25 → subtotal=50; costo_peps=2*10=20; margen=30
  assert.equal(res.body.sale.subtotal, 50);
  assert.equal(res.body.sale.total, 50);
  assert.equal(res.body.sale.costo_peps_total, 20);
  assert.equal(res.body.sale.margen, 30);

  // Verificar sale_items
  assert.equal(res.body.items.length, 1);
  assert.equal(res.body.items[0].qty_base, 2);
  assert.equal(res.body.items[0].costo_peps, 20);

  // Verificar stock_balances decrementado: era 20, se consumió 2 → 18
  const stockRes = await pool.query(
    'SELECT qty_available::numeric FROM stock_balances WHERE product_id = $1',
    [PRODUCT_ID],
  );
  assert.equal(Number(stockRes.rows[0].qty_available), 18);

  // Verificar stock_lot qty_remaining decrementado
  const lotRes = await pool.query(
    "SELECT qty_remaining::numeric FROM stock_lots WHERE product_id = $1 AND lot_code = 'LOT-INIT'",
    [PRODUCT_ID],
  );
  assert.equal(Number(lotRes.rows[0].qty_remaining), 18);

  // Verificar movement 'venta' creado
  const movRes = await pool.query(
    "SELECT * FROM movements WHERE reference_type = 'sale' AND reference_id = $1",
    [saleId1],
  );
  assert.equal(movRes.rows.length, 1);
  assert.equal(movRes.rows[0].tipo, 'venta');
  assert.equal(Number(movRes.rows[0].qty_base), 2);
  assert.equal(Number(movRes.rows[0].unit_cost), 10);
});

// --- POST discount + obsequio ---

t('POST /api/sales con discount → total reducido correctamente', async () => {
  const res = await api(
    'POST',
    '/api/sales',
    buildSalePayload({ discount: 10 }),
    SID,
  );
  assert.equal(res.status, 201);
  // qty=2, price=25 → subtotal=50; discount=10 → total=40
  assert.equal(res.body.sale.subtotal, 50);
  assert.equal(res.body.sale.discount, 10);
  assert.equal(res.body.sale.total, 40);
  assert.equal(res.body.sale.margen, 20); // 40 - 20 (costo) = 20
});

t(
  'POST /api/sales con unit_price=0 (obsequio) → 201, margen negativo',
  async () => {
    const res = await api(
      'POST',
      '/api/sales',
      {
        items: [
          {
            product_id: PRODUCT_ID,
            presentation: 'unidad',
            qty_presentation: 1,
            unit_price: 0,
          },
        ],
      },
      SID,
    );
    assert.equal(res.status, 201);
    assert.equal(res.body.sale.total, 0);
    assert.equal(res.body.sale.costo_peps_total, 10);
    assert.equal(res.body.sale.margen, -10);
  },
);

// --- POST stock insuficiente con datos reales (después de consumir) ---

t('POST /api/sales con qty > stock actual → 409', async () => {
  // Ya hay 15 disponibles aprox (después de los tests anteriores)
  const res = await api(
    'POST',
    '/api/sales',
    {
      items: [
        {
          product_id: PRODUCT_ID,
          presentation: 'unidad',
          qty_presentation: 9999,
          unit_price: 10,
        },
      ],
    },
    SID,
  );
  assert.equal(res.status, 409);
  assert.equal(res.body.code, 'INSUFFICIENT_STOCK');
});

// --- GET ---

t('GET /api/sales sin auth → 401', async () => {
  const res = await api('GET', '/api/sales');
  assert.equal(res.status, 401);
});

t('GET /api/sales listado con filtros', async () => {
  const res = await api('GET', '/api/sales?page=1&limit=10', null, SID);
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.data));
  assert.ok(res.body.meta);
  assert.equal(res.body.meta.page, 1);
  assert.equal(res.body.meta.limit, 10);
});

t('GET /api/sales/:id → 200 con sale + items', async () => {
  const res = await api('GET', `/api/sales/${saleId1}`, null, SID);
  assert.equal(res.status, 200);
  assert.equal(res.body.sale.id, saleId1);
  assert.ok(Array.isArray(res.body.items));
  assert.ok(res.body.items.length >= 1);
});

t('GET /api/sales/:id inexistente → 404 SALE_NOT_FOUND', async () => {
  const res = await api('GET', '/api/sales/999999999', null, SID);
  assert.equal(res.status, 404);
  assert.equal(res.body.code, 'SALE_NOT_FOUND');
});
