/**
 * @file /tests/fifo.service.test.js
 * @description Tests del servicio FIFO (unit + integración real).
 * Los tests de "consumeFifo" con DB real necesitan RUN_INTEGRATION_TESTS=1.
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

let pool;
let TEST_USER_ID;
let RUN_ID;
let PRODUCT_ID;

if (RUN) {
  const dbModule = await import('../src/config/db.js');
  pool = dbModule.pool;

  before(async () => {
    RUN_ID = crypto.randomUUID().slice(0, 8);
    const email = `test-fifo-${RUN_ID}@test.local`;
    const hash = await bcrypt.hash('TestPass123', 4);
    const u = await pool.query(
      'INSERT INTO users (email, password_hash, nombre, rol, active) VALUES ($1, $2, $3, $4, true) RETURNING id',
      [email, hash, 'Test FIFO', 'admin'],
    );
    TEST_USER_ID = u.rows[0].id;

    const p = await pool.query(
      'INSERT INTO products (sku, name, base_unit, active) VALUES ($1, $2, $3, true) RETURNING id',
      [`TEST-FIFO-${RUN_ID}`, `Product FIFO ${RUN_ID}`, 'unidad'],
    );
    PRODUCT_ID = Number(p.rows[0].id);
  });

  after(async () => {
    // Limpiar
    await pool.query(`DELETE FROM movements WHERE product_id = $1`, [
      PRODUCT_ID,
    ]);
    await pool.query(`DELETE FROM stock_lots WHERE product_id = $1`, [
      PRODUCT_ID,
    ]);
    await pool.query(`DELETE FROM products WHERE id = $1`, [PRODUCT_ID]);
    await pool.query(
      'DELETE FROM audit_log WHERE user_id IN (SELECT id FROM users WHERE email LIKE $1)',
      [`test-fifo-${RUN_ID}%`],
    );
    await pool.query('DELETE FROM users WHERE email LIKE $1', [
      `test-fifo-${RUN_ID}%`,
    ]);
    await pool.end();
  });
}

const insertLot = async (receivedAt, qty, cost) => {
  await pool.query(
    `INSERT INTO stock_lots (product_id, warehouse_id, lot_code, qty_initial, qty_remaining, unit_cost_real, received_at)
     VALUES ($1, 1, $2, $3, $3, $4, $5)`,
    [
      PRODUCT_ID,
      `LOT-${crypto.randomUUID().slice(0, 8)}`,
      qty,
      cost,
      receivedAt,
    ],
  );
};

// --- Tests de integración FIFO ---

t('FIFO: 2 lotes, consume del más viejo primero', async () => {
  // Limpiar lotes previos de este producto
  await pool.query('DELETE FROM movements WHERE product_id = $1', [PRODUCT_ID]);
  await pool.query('DELETE FROM stock_lots WHERE product_id = $1', [
    PRODUCT_ID,
  ]);

  // Lote viejo (10 unidades a $10) y lote nuevo (10 unidades a $20)
  await insertLot('2024-01-01T00:00:00Z', 10, 10);
  await insertLot('2024-06-01T00:00:00Z', 10, 20);

  const fifoService = (await import('../src/models/services/fifo.service.js'))
    .default;
  const { withTransaction } = await import('../src/config/db.js');

  const result = await withTransaction(async (client) => {
    return await fifoService.consumeFifo(
      { productId: PRODUCT_ID, warehouseId: 1, qtyNeeded: 5 },
      client,
    );
  });

  assert.equal(result.consumptions.length, 1);
  assert.equal(result.consumptions[0].qty_taken, 5);
  assert.equal(result.consumptions[0].unit_cost_real, 10);
  assert.equal(result.costoPepsTotal, 50);
});

t('FIFO: split entre 2 lotes (consume 15 de 2×10)', async () => {
  await pool.query('DELETE FROM movements WHERE product_id = $1', [PRODUCT_ID]);
  await pool.query('DELETE FROM stock_lots WHERE product_id = $1', [
    PRODUCT_ID,
  ]);

  await insertLot('2024-01-01T00:00:00Z', 10, 10);
  await insertLot('2024-06-01T00:00:00Z', 10, 20);

  const fifoService = (await import('../src/models/services/fifo.service.js'))
    .default;
  const { withTransaction } = await import('../src/config/db.js');

  const result = await withTransaction(async (client) => {
    return await fifoService.consumeFifo(
      { productId: PRODUCT_ID, warehouseId: 1, qtyNeeded: 15 },
      client,
    );
  });

  assert.equal(result.consumptions.length, 2);
  assert.equal(result.consumptions[0].qty_taken, 10);
  assert.equal(result.consumptions[0].unit_cost_real, 10);
  assert.equal(result.consumptions[1].qty_taken, 5);
  assert.equal(result.consumptions[1].unit_cost_real, 20);
  assert.equal(result.costoPepsTotal, 200); // 10×10 + 5×20
});

t('FIFO: stock insuficiente → AppError INSUFFICIENT_STOCK', async () => {
  await pool.query('DELETE FROM movements WHERE product_id = $1', [PRODUCT_ID]);
  await pool.query('DELETE FROM stock_lots WHERE product_id = $1', [
    PRODUCT_ID,
  ]);

  await insertLot('2024-01-01T00:00:00Z', 3, 10);

  const fifoService = (await import('../src/models/services/fifo.service.js'))
    .default;
  const { withTransaction } = await import('../src/config/db.js');

  await assert.rejects(
    () =>
      withTransaction(async (client) => {
        return await fifoService.consumeFifo(
          { productId: PRODUCT_ID, warehouseId: 1, qtyNeeded: 10 },
          client,
        );
      }),
    (err) => {
      assert.equal(err.code, 'INSUFFICIENT_STOCK');
      assert.equal(err.status, 409);
      assert.equal(err.details.available, 3);
      assert.equal(err.details.requested, 10);
      return true;
    },
  );
});

t('FIFO: lote con qty_remaining=0 no se consume', async () => {
  await pool.query('DELETE FROM movements WHERE product_id = $1', [PRODUCT_ID]);
  await pool.query('DELETE FROM stock_lots WHERE product_id = $1', [
    PRODUCT_ID,
  ]);

  // Lote 1: ya agotado (0 remaining)
  await pool.query(
    `INSERT INTO stock_lots (product_id, warehouse_id, lot_code, qty_initial, qty_remaining, unit_cost_real, received_at)
     VALUES ($1, 1, 'LOT-AGOTADO', 10, 0, 10, '2024-01-01T00:00:00Z')`,
    [PRODUCT_ID],
  );
  // Lote 2: activo
  await insertLot('2024-06-01T00:00:00Z', 5, 20);

  const fifoService = (await import('../src/models/services/fifo.service.js'))
    .default;
  const { withTransaction } = await import('../src/config/db.js');

  const result = await withTransaction(async (client) => {
    return await fifoService.consumeFifo(
      { productId: PRODUCT_ID, warehouseId: 1, qtyNeeded: 3 },
      client,
    );
  });

  assert.equal(result.consumptions.length, 1);
  assert.equal(result.consumptions[0].unit_cost_real, 20);
  assert.equal(result.costoPepsTotal, 60); // 3 × 20
});
