/**
 * @file /tests/stock.integration.test.js
 * @description Tests de integración HTTP de stock derivado.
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
let PRODUCT_A_ID; // 100 stock, sm=5, pr=10 → ok
let PRODUCT_B_ID; // 5 stock, sm=10, pr=10 → low + reorder
let PRODUCT_C_ID; // 0 stock, sm=5, pr=10 → zero + reorder
let PRODUCT_D_ID; // 15 stock, sm=10, pr=10 → ok
let PRODUCT_E_ID; // 20 stock, inactive → hidden por active filter

if (RUN) {
  const serverModule = await import('../src/server.js');
  app = serverModule.default;
  const dbModule = await import('../src/config/db.js');
  pool = dbModule.pool;

  before(async () => {
    RUN_ID = crypto.randomUUID().slice(0, 8);
    SKU_PREFIX = `TEST-STK-${RUN_ID}`;
    TEST_EMAIL = `test-stk-${RUN_ID}@test.local`;

    const hash = await bcrypt.hash('TestPass123', 4);
    const userRes = await pool.query(
      'INSERT INTO users (email, password_hash, nombre, rol, active) VALUES ($1, $2, $3, $4, true) RETURNING id',
      [TEST_EMAIL, hash, 'Test STK', 'admin'],
    );
    TEST_USER_ID = userRes.rows[0].id;

    const createProduct = async (suffix, sm, pr, category, active = true) => {
      const { rows } = await pool.query(
        `INSERT INTO products (sku, name, base_unit, stock_minimo, punto_reorden, category, active)
         VALUES ($1, $2, 'unidad', $3, $4, $5, $6) RETURNING id`,
        [
          `${SKU_PREFIX}-${suffix}`,
          `Product STK ${suffix} ${RUN_ID}`,
          sm,
          pr,
          category,
          active,
        ],
      );
      return Number(rows[0].id);
    };

    PRODUCT_A_ID = await createProduct('A', 5, 10, 'TestCat');
    PRODUCT_B_ID = await createProduct('B', 10, 10, 'TestCat');
    PRODUCT_C_ID = await createProduct('C', 5, 10, 'OtherCat');
    PRODUCT_D_ID = await createProduct('D', 10, 10, null);
    PRODUCT_E_ID = await createProduct('E', 5, 10, 'TestCat', false);

    const createMovement = async (productId, qty, cost) => {
      await pool.query(
        `INSERT INTO movements (tipo, product_id, warehouse_id, qty_base, unit_cost, total_cost, created_by)
         VALUES ('compra', $1, 1, $2, $3, $4, $5)`,
        [productId, qty, cost, qty * cost, TEST_USER_ID],
      );
    };

    await createMovement(PRODUCT_A_ID, 100, 10);
    await createMovement(PRODUCT_B_ID, 5, 10);
    await createMovement(PRODUCT_D_ID, 15, 10);
    await createMovement(PRODUCT_E_ID, 20, 10);
    // PRODUCT_C_ID: sin movimientos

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
    await pool.query(
      `DELETE FROM movements WHERE product_id IN (SELECT id FROM products WHERE sku LIKE '${SKU_PREFIX}%')`,
    );
    await pool.query(`DELETE FROM products WHERE sku LIKE '${SKU_PREFIX}%'`);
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
  return { status: res.status, body: json };
};

const findProduct = (list, id) => list.find((p) => p.product_id === id);

// --- GET /api/stock ---

t('GET /api/stock sin auth → 401', async () => {
  const res = await api('GET', '/api/stock');
  assert.equal(res.status, 401);
});

t('GET /api/stock happy → solo productos con stock > 0', async () => {
  const res = await api('GET', `/api/stock?search=${SKU_PREFIX}`, SID);
  assert.equal(res.status, 200);
  const skus = res.body.data.map((p) => p.sku);
  assert.ok(skus.includes(`${SKU_PREFIX}-A`));
  assert.ok(skus.includes(`${SKU_PREFIX}-B`));
  assert.ok(skus.includes(`${SKU_PREFIX}-D`));
  assert.ok(!skus.includes(`${SKU_PREFIX}-C`)); // stock=0, hidden
  assert.ok(!skus.includes(`${SKU_PREFIX}-E`)); // inactive, hidden
});

t(
  'GET /api/stock?includeZero=true → incluye productos con stock=0',
  async () => {
    const res = await api(
      'GET',
      `/api/stock?search=${SKU_PREFIX}&includeZero=true`,
      SID,
    );
    assert.equal(res.status, 200);
    const skus = res.body.data.map((p) => p.sku);
    assert.ok(skus.includes(`${SKU_PREFIX}-C`));
  },
);

t(
  'GET /api/stock?includeInactive=true → incluye productos inactivos',
  async () => {
    const res = await api(
      'GET',
      `/api/stock?search=${SKU_PREFIX}&includeInactive=true`,
      SID,
    );
    assert.equal(res.status, 200);
    const skus = res.body.data.map((p) => p.sku);
    assert.ok(skus.includes(`${SKU_PREFIX}-E`));
  },
);

t('GET /api/stock?category=TestCat → filtra por categoría', async () => {
  const res = await api(
    'GET',
    `/api/stock?search=${SKU_PREFIX}&category=TestCat`,
    SID,
  );
  assert.equal(res.status, 200);
  const skus = res.body.data.map((p) => p.sku);
  assert.ok(skus.includes(`${SKU_PREFIX}-A`));
  assert.ok(skus.includes(`${SKU_PREFIX}-B`));
  assert.ok(!skus.includes(`${SKU_PREFIX}-C`)); // category=OtherCat
  assert.ok(!skus.includes(`${SKU_PREFIX}-D`)); // category=null
});

t('stock_status: A=ok, B=low, C=zero (con includeZero), D=ok', async () => {
  const res = await api(
    'GET',
    `/api/stock?search=${SKU_PREFIX}&includeZero=true`,
    SID,
  );
  assert.equal(res.status, 200);

  const pA = findProduct(res.body.data, PRODUCT_A_ID);
  const pB = findProduct(res.body.data, PRODUCT_B_ID);
  const pC = findProduct(res.body.data, PRODUCT_C_ID);
  const pD = findProduct(res.body.data, PRODUCT_D_ID);

  assert.equal(pA.stock_status, 'ok');
  assert.equal(pB.stock_status, 'low');
  assert.equal(pC.stock_status, 'zero');
  assert.equal(pD.stock_status, 'ok');
});

// --- GET /api/stock/:productId/kardex ---

t('GET /api/stock/:id/kardex sin auth → 401', async () => {
  const res = await api('GET', `/api/stock/${PRODUCT_A_ID}/kardex`);
  assert.equal(res.status, 401);
});

t('GET /api/stock/:id/kardex happy → product + 1 movement', async () => {
  const res = await api('GET', `/api/stock/${PRODUCT_A_ID}/kardex`, SID);
  assert.equal(res.status, 200);
  assert.equal(res.body.product.id, PRODUCT_A_ID);
  assert.equal(res.body.product.sku, `${SKU_PREFIX}-A`);
  assert.ok(Array.isArray(res.body.data));
  assert.equal(res.body.data.length, 1);
  assert.equal(res.body.data[0].tipo, 'compra');
  assert.equal(Number(res.body.data[0].qty_base), 100);
});

t(
  'GET /api/stock/:id/kardex product sin movimientos → data vacía',
  async () => {
    const res = await api('GET', `/api/stock/${PRODUCT_C_ID}/kardex`, SID);
    assert.equal(res.status, 200);
    assert.equal(res.body.product.id, PRODUCT_C_ID);
    assert.deepEqual(res.body.data, []);
    assert.equal(res.body.meta.total, 0);
  },
);

t('GET /api/stock/:id/kardex inexistente → 404', async () => {
  const res = await api('GET', '/api/stock/999999999/kardex', SID);
  assert.equal(res.status, 404);
  assert.equal(res.body.code, 'PRODUCT_NOT_FOUND');
});

t(
  'GET /api/stock/:id/kardex?tipo=venta → 0 movimientos (solo hay compras)',
  async () => {
    const res = await api(
      'GET',
      `/api/stock/${PRODUCT_A_ID}/kardex?tipo=venta`,
      SID,
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.data.length, 0);
  },
);

t('GET /api/stock/:id/kardex?tipo=INVALID → 422', async () => {
  const res = await api(
    'GET',
    `/api/stock/${PRODUCT_A_ID}/kardex?tipo=INVALID`,
    SID,
  );
  assert.equal(res.status, 422);
  assert.equal(res.body.code, 'VALIDATION_FAILED');
});

t('GET /api/stock/:id/kardex?fecha_desde inválida → 422', async () => {
  const res = await api(
    'GET',
    `/api/stock/${PRODUCT_A_ID}/kardex?fecha_desde=15/01/2025`,
    SID,
  );
  assert.equal(res.status, 422);
  assert.equal(res.body.code, 'VALIDATION_FAILED');
});

t('GET /api/stock/:id/kardex?fecha_desde=futuro → 0 movimientos', async () => {
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const res = await api(
    'GET',
    `/api/stock/${PRODUCT_A_ID}/kardex?fecha_desde=${tomorrow}`,
    SID,
  );
  assert.equal(res.status, 200);
  assert.equal(res.body.data.length, 0);
});

// --- GET /api/stock/reorder ---

t('GET /api/stock/reorder sin auth → 401', async () => {
  const res = await api('GET', '/api/stock/reorder');
  assert.equal(res.status, 401);
});

t('GET /api/stock/reorder happy → B y C en reorder', async () => {
  const res = await api('GET', `/api/stock/reorder?search=${SKU_PREFIX}`, SID);
  assert.equal(res.status, 200);
  const ids = res.body.data.map((p) => p.product_id);
  assert.ok(ids.includes(PRODUCT_B_ID));
  assert.ok(ids.includes(PRODUCT_C_ID));
  assert.ok(!ids.includes(PRODUCT_A_ID)); // 100 >= 10
  assert.ok(!ids.includes(PRODUCT_D_ID)); // 15 >= 10
  assert.ok(!ids.includes(PRODUCT_E_ID)); // inactive
});

t('GET /api/stock/reorder suggested_qty correcto', async () => {
  const res = await api('GET', `/api/stock/reorder?search=${SKU_PREFIX}`, SID);
  assert.equal(res.status, 200);
  const pB = res.body.data.find((p) => p.product_id === PRODUCT_B_ID);
  const pC = res.body.data.find((p) => p.product_id === PRODUCT_C_ID);
  assert.equal(pB.suggested_qty, 5); // 10 - 5
  assert.equal(pC.suggested_qty, 10); // 10 - 0
});
