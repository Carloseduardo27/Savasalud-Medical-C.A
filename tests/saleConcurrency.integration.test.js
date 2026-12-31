/**
 * @file /tests/saleConcurrency.integration.test.js
 * @description Tests de concurrencia real para ventas PEPS.
 * Prueba que FOR UPDATE SKIP LOCKED evita sobreventa cuando 2 ventas
 * compiten por el mismo último lote.
 *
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

// Productos para cada test de concurrencia
let P1_ID; // 1 lote con 10 unidades exactas
let P2_ID; // 2 lotes: 5 + 5 unidades
let P3_ID; // 1 lote con 3 unidades (para stock insuficiente)

if (RUN) {
  const serverModule = await import('../src/server.js');
  app = serverModule.default;
  const dbModule = await import('../src/config/db.js');
  pool = dbModule.pool;

  before(async () => {
    RUN_ID = crypto.randomUUID().slice(0, 8);
    SKU_PREFIX = `TEST-CONC-${RUN_ID}`;
    TEST_EMAIL = `test-conc-${RUN_ID}@test.local`;

    const hash = await bcrypt.hash('TestPass123', 4);
    const u = await pool.query(
      'INSERT INTO users (email, password_hash, nombre, rol, active) VALUES ($1, $2, $3, $4, true) RETURNING id',
      [TEST_EMAIL, hash, 'Test CONC', 'admin'],
    );
    TEST_USER_ID = Number(u.rows[0].id);

    // Helper: crear producto + presentation + lote(s) + movement de compra
    const createProductWithLots = async (suffix, lots) => {
      const p = await pool.query(
        'INSERT INTO products (sku, name, base_unit, active) VALUES ($1, $2, $3, true) RETURNING id',
        [
          `${SKU_PREFIX}-${suffix}`,
          `Product CONC ${suffix} ${RUN_ID}`,
          'unidad',
        ],
      );
      const productId = Number(p.rows[0].id);

      await pool.query(
        `INSERT INTO product_presentations (product_id, name, factor) VALUES ($1, 'unidad', 1)`,
        [productId],
      );

      let totalQty = 0;
      for (let i = 0; i < lots.length; i++) {
        const { qty, cost } = lots[i];
        totalQty += qty;
        await pool.query(
          `INSERT INTO stock_lots (product_id, warehouse_id, lot_code, qty_initial, qty_remaining, unit_cost_real, received_at)
           VALUES ($1, 1, $2, $3, $3, $4, NOW() + INTERVAL '${i} seconds')`,
          [productId, `LOT-${suffix}-${i}`, qty, cost],
        );
      }

      // Movement inicial de compra (para stock_balances)
      await pool.query(
        `INSERT INTO movements (tipo, product_id, warehouse_id, qty_base, unit_cost, total_cost, created_by)
         VALUES ('compra', $1, 1, $2, 10, $3, $4)`,
        [productId, totalQty, totalQty * 10, TEST_USER_ID],
      );

      return productId;
    };

    P1_ID = await createProductWithLots('1', [{ qty: 10, cost: 10 }]);
    P2_ID = await createProductWithLots('2', [
      { qty: 5, cost: 10 },
      { qty: 5, cost: 20 },
    ]);
    P3_ID = await createProductWithLots('3', [{ qty: 3, cost: 10 }]);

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

    const productIds = [P1_ID, P2_ID, P3_ID];

    await pool.query(
      `DELETE FROM movements WHERE product_id = ANY($1::bigint[])`,
      [productIds],
    );
    const saleIds = `SELECT id FROM sales WHERE created_by = $1`;
    await pool.query(`DELETE FROM sale_items WHERE sale_id IN (${saleIds})`, [
      TEST_USER_ID,
    ]);
    await pool.query('DELETE FROM sales WHERE created_by = $1', [TEST_USER_ID]);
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

// ============================================================================
// TEST 1: 2 ventas simultáneas del último lote → 1 ok, 1 409
// ============================================================================

t(
  'CONCURRENCIA: 2 ventas simultáneas del último lote → 1 ok (201), 1 fail (409)',
  async () => {
    // P1 tiene exactamente 10 unidades en 1 lote
    const payload = {
      items: [
        {
          product_id: P1_ID,
          presentation: 'unidad',
          qty_presentation: 10,
          unit_price: 25,
        },
      ],
    };

    const [r1, r2] = await Promise.all([
      api('POST', '/api/sales', payload, SID),
      api('POST', '/api/sales', payload, SID),
    ]);

    // Statuses ordenados: [201, 409]
    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    assert.deepEqual(
      statuses,
      [201, 409],
      `Se esperaba 1×201 y 1×409, se obtuvo: [${r1.status}, ${r2.status}]`,
    );

    // El que falló debe tener INSUFFICIENT_STOCK
    const failed = r1.status === 409 ? r1 : r2;
    assert.equal(failed.body.code, 'INSUFFICIENT_STOCK');
    assert.equal(failed.body.details.requested, 10);

    // Verificar stock_balances: debe ser 0 (no negativo)
    const stockRes = await pool.query(
      'SELECT qty_available::numeric AS q FROM stock_balances WHERE product_id = $1',
      [P1_ID],
    );
    assert.equal(Number(stockRes.rows[0].q), 0);

    // Verificar stock_lot: qty_remaining = 0
    const lotRes = await pool.query(
      'SELECT qty_remaining::numeric AS q FROM stock_lots WHERE product_id = $1',
      [P1_ID],
    );
    assert.equal(Number(lotRes.rows[0].q), 0);

    // Verificar que solo hay 1 sale_item (solo la venta que pasó)
    const saleItemsRes = await pool.query(
      'SELECT COUNT(*)::int AS c FROM sale_items si JOIN sales s ON s.id = si.sale_id WHERE s.created_by = $1 AND si.product_id = $2',
      [TEST_USER_ID, P1_ID],
    );
    assert.equal(saleItemsRes.rows[0].c, 1);

    // Verificar que solo hay 1 movement de tipo 'venta' para este producto
    const movRes = await pool.query(
      "SELECT COUNT(*)::int AS c FROM movements WHERE product_id = $1 AND tipo = 'venta'",
      [P1_ID],
    );
    assert.equal(movRes.rows[0].c, 1);
  },
);

// ============================================================================
// TEST 2: 2 ventas simultáneas pidiendo 6 de un lote con 5+5 (ambas necesitan 2 lotes)
// ============================================================================

t(
  'CONCURRENCIA: 2 ventas simultáneas sobre 2 lotes → 1 ok (201), 1 fail (409)',
  async () => {
    // P2 tiene 2 lotes: 5 + 5 = 10 total
    // Cada request pide 6 unidades (necesita 2 lotes: 5 del primero + 1 del segundo)
    const payload = {
      items: [
        {
          product_id: P2_ID,
          presentation: 'unidad',
          qty_presentation: 6,
          unit_price: 25,
        },
      ],
    };

    const [r1, r2] = await Promise.all([
      api('POST', '/api/sales', payload, SID),
      api('POST', '/api/sales', payload, SID),
    ]);

    // Uno debe ganar, otro fallar
    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    assert.deepEqual(
      statuses,
      [201, 409],
      `Se esperaba 1×201 y 1×409, se obtuvo: [${r1.status}, ${r2.status}]`,
    );

    // El stock final debe ser 4 (10 - 6) — no negativo
    const stockRes = await pool.query(
      'SELECT qty_available::numeric AS q FROM stock_balances WHERE product_id = $1',
      [P2_ID],
    );
    assert.equal(Number(stockRes.rows[0].q), 4);

    // Verificar que el primer lote se consumió completamente (qty_remaining=0)
    const lot1Res = await pool.query(
      "SELECT qty_remaining::numeric AS q FROM stock_lots WHERE product_id = $1 AND lot_code = 'LOT-2-0'",
      [P2_ID],
    );
    assert.equal(Number(lot1Res.rows[0].q), 0);

    // Y el segundo lote tiene 4 restantes
    const lot2Res = await pool.query(
      "SELECT qty_remaining::numeric AS q FROM stock_lots WHERE product_id = $1 AND lot_code = 'LOT-2-1'",
      [P2_ID],
    );
    assert.equal(Number(lot2Res.rows[0].q), 4);
  },
);

// ============================================================================
// TEST 3: 3 ventas simultáneas de 4 unidades cada una sobre 10 disponibles
// → 2 ok, 1 fail (porque 4+4=8 ≤ 10, pero 4+4+4=12 > 10)
// ============================================================================

t(
  'CONCURRENCIA: 3 ventas simultáneas de 4u → 2 ok (201), 1 fail (409)',
  async () => {
    // Crear producto nuevo con 10 unidades exactas
    const p = await pool.query(
      'INSERT INTO products (sku, name, base_unit, active) VALUES ($1, $2, $3, true) RETURNING id',
      [`${SKU_PREFIX}-4`, `Product CONC 4 ${RUN_ID}`, 'unidad'],
    );
    const P4_ID = Number(p.rows[0].id);

    await pool.query(
      `INSERT INTO product_presentations (product_id, name, factor) VALUES ($1, 'unidad', 1)`,
      [P4_ID],
    );
    await pool.query(
      `INSERT INTO stock_lots (product_id, warehouse_id, lot_code, qty_initial, qty_remaining, unit_cost_real, received_at)
       VALUES ($1, 1, 'LOT-4-0', 10, 10, 10, NOW())`,
      [P4_ID],
    );
    await pool.query(
      `INSERT INTO movements (tipo, product_id, warehouse_id, qty_base, unit_cost, total_cost, created_by)
       VALUES ('compra', $1, 1, 10, 10, 100, $2)`,
      [P4_ID, TEST_USER_ID],
    );

    const payload = {
      items: [
        {
          product_id: P4_ID,
          presentation: 'unidad',
          qty_presentation: 4,
          unit_price: 25,
        },
      ],
    };

    try {
      const [r1, r2, r3] = await Promise.all([
        api('POST', '/api/sales', payload, SID),
        api('POST', '/api/sales', payload, SID),
        api('POST', '/api/sales', payload, SID),
      ]);

      const statuses = [r1.status, r2.status, r3.status].sort((a, b) => a - b);
      assert.deepEqual(
        statuses,
        [201, 201, 409],
        `Se esperaba 2×201 + 1×409, se obtuvo: [${r1.status}, ${r2.status}, ${r3.status}]`,
      );

      // Stock final: 10 - 8 = 2
      const stockRes = await pool.query(
        'SELECT qty_available::numeric AS q FROM stock_balances WHERE product_id = $1',
        [P4_ID],
      );
      assert.equal(Number(stockRes.rows[0].q), 2);
    } finally {
      // Cleanup P4
      await pool.query('DELETE FROM movements WHERE product_id = $1', [P4_ID]);
      await pool.query(`DELETE FROM sale_items WHERE product_id = $1`, [P4_ID]);
      await pool.query(
        `DELETE FROM sales WHERE id NOT IN (SELECT DISTINCT sale_id FROM sale_items)`,
      );
      await pool.query('DELETE FROM stock_lots WHERE product_id = $1', [P4_ID]);
      await pool.query(
        `DELETE FROM product_presentations WHERE product_id = $1`,
        [P4_ID],
      );
      await pool.query('DELETE FROM products WHERE id = $1', [P4_ID]);
    }
  },
);

// ============================================================================
// TEST 4: Venta que pide más que el stock → 409 inmediato (sin concurrencia)
// ============================================================================

t(
  'VENTA: pedir 5 unidades cuando solo hay 3 → 409 INSUFFICIENT_STOCK',
  async () => {
    // P3 tiene 1 lote con 3 unidades
    const payload = {
      items: [
        {
          product_id: P3_ID,
          presentation: 'unidad',
          qty_presentation: 5,
          unit_price: 25,
        },
      ],
    };

    const res = await api('POST', '/api/sales', payload, SID);
    assert.equal(res.status, 409);
    assert.equal(res.body.code, 'INSUFFICIENT_STOCK');
    assert.equal(res.body.details.available, 3);
    assert.equal(res.body.details.requested, 5);

    // El stock debe seguir siendo 3 (no se consumió nada)
    const stockRes = await pool.query(
      'SELECT qty_available::numeric AS q FROM stock_balances WHERE product_id = $1',
      [P3_ID],
    );
    assert.equal(Number(stockRes.rows[0].q), 3);

    // El lote debe seguir con qty_remaining = 3
    const lotRes = await pool.query(
      'SELECT qty_remaining::numeric AS q FROM stock_lots WHERE product_id = $1',
      [P3_ID],
    );
    assert.equal(Number(lotRes.rows[0].q), 3);
  },
);
