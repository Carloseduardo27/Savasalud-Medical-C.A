/**
 * @file /tests/purchase.calculator.test.js
 * @description Tests unitarios de la calculadora de costos (PEPS + flete).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateCosts } from '../src/models/services/purchase.calculator.js';

test('1 item sin IVA ni flete → costo_real_unitario = unit_cost', () => {
  const r = calculateCosts([{ qty_base: 10, unit_cost: 5, iva_rate: 0 }], 0);
  assert.equal(r.items[0].costo_real_unitario, 5);
  assert.equal(r.totals.total, 50);
});

test('1 item con IVA 16% → costo_real_unitario incluye IVA', () => {
  const r = calculateCosts([{ qty_base: 10, unit_cost: 5, iva_rate: 16 }], 0);
  // subtotal = 50, iva = 8, total = 58, unitario = 5.8
  assert.equal(r.items[0].subtotal_base, 50);
  assert.equal(r.items[0].iva_amount, 8);
  assert.equal(r.items[0].costo_real_unitario, 5.8);
  assert.equal(r.totals.total, 58);
});

test('1 item con IVA + flete → flete va al único item', () => {
  const r = calculateCosts([{ qty_base: 10, unit_cost: 5, iva_rate: 16 }], 20);
  // base=50, iva=8, freight=20 → total=78, unitario=7.8
  assert.equal(r.items[0].freight_share, 20);
  assert.equal(r.items[0].costo_real_unitario, 7.8);
  assert.equal(r.totals.total, 78);
});

test('2 items iguales con flete → flete repartido 50/50', () => {
  const r = calculateCosts(
    [
      { qty_base: 5, unit_cost: 10, iva_rate: 0 }, // subtotal 50
      { qty_base: 5, unit_cost: 10, iva_rate: 0 }, // subtotal 50
    ],
    30,
  );
  assert.equal(r.items[0].freight_share, 15);
  assert.equal(r.items[1].freight_share, 15);
});

test('2 items distintos con flete → flete proporcional al subtotal', () => {
  const r = calculateCosts(
    [
      { qty_base: 2, unit_cost: 25, iva_rate: 0 }, // subtotal 50 (25%)
      { qty_base: 10, unit_cost: 15, iva_rate: 0 }, // subtotal 150 (75%)
    ],
    40,
  );
  // total_subtotal = 200
  // item 1 freight = 40 * (50/200) = 10
  // item 2 freight = 40 * (150/200) = 30
  assert.equal(r.items[0].freight_share, 10);
  assert.equal(r.items[1].freight_share, 30);
  assert.equal(r.totals.total, 240); // 200 + 40
});

test('2 items con IVA distintos → cada uno con su IVA', () => {
  const r = calculateCosts(
    [
      { qty_base: 1, unit_cost: 100, iva_rate: 16 }, // iva 16
      { qty_base: 1, unit_cost: 100, iva_rate: 8 }, // iva 8
    ],
    0,
  );
  assert.equal(r.items[0].iva_amount, 16);
  assert.equal(r.items[1].iva_amount, 8);
  assert.equal(r.totals.iva_total, 24);
  assert.equal(r.totals.total, 224);
});

test('totales: subtotal_base + iva_total + freight_cost = total', () => {
  const r = calculateCosts(
    [
      { qty_base: 3, unit_cost: 20, iva_rate: 16 },
      { qty_base: 5, unit_cost: 8, iva_rate: 16 },
    ],
    15,
  );
  const { subtotal_base, iva_total, freight_cost, total } = r.totals;
  const sum = subtotal_base + iva_total + freight_cost;
  assert.equal(total, sum);
});

test('fallback cuando todos unit_cost = 0 → flete por cantidad', () => {
  const r = calculateCosts(
    [
      { qty_base: 2, unit_cost: 0, iva_rate: 0 }, // qty 2 (25%)
      { qty_base: 6, unit_cost: 0, iva_rate: 0 }, // qty 6 (75%)
    ],
    40,
  );
  assert.equal(r.items[0].freight_share, 10);
  assert.equal(r.items[1].freight_share, 30);
});

test('freight = 0 → freight_share = 0 en todos los items', () => {
  const r = calculateCosts(
    [
      { qty_base: 5, unit_cost: 10, iva_rate: 16 },
      { qty_base: 3, unit_cost: 20, iva_rate: 16 },
    ],
    0,
  );
  assert.equal(r.items[0].freight_share, 0);
  assert.equal(r.items[1].freight_share, 0);
});

test('suma de freight_share = freight exacto (rounding)', () => {
  const r = calculateCosts(
    [
      { qty_base: 1, unit_cost: 1, iva_rate: 0 },
      { qty_base: 1, unit_cost: 1, iva_rate: 0 },
      { qty_base: 1, unit_cost: 1, iva_rate: 0 },
    ],
    100,
  );
  const sum = r.items.reduce((s, i) => s + i.freight_share, 0);
  assert.equal(sum, 100);
});
