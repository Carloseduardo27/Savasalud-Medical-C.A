/**
 * @file /src/models/services/reports.service.js
 * @description Agregaciones de reportes ejecutivos. Solo lectura.
 * 4 reportes JSON: stock, kardex, purchases, sales.
 *
 * Conts: deferred to Fase 3 (necesita datos de conteos).
 */

import { query } from '../../config/db.js';
import { AppError } from '../errors/AppError.js';

const ROUND4 = (n) => Math.round(Number(n) * 10000) / 10000;
const ROUND1 = (n) => Math.round(Number(n) * 10) / 10;

const ENTRADAS = new Set(['compra', 'ajuste_positivo', 'devolucion_cliente']);

// ============================================================
// Reporte de Stock
// ============================================================

/**
 * @param {{ includeZero?: boolean, includeInactive?: boolean }} [opts]
 */
export const getStockReport = async ({
  includeZero = true,
  includeInactive = false,
} = {}) => {
  const conditions = [];
  if (!includeZero) conditions.push('COALESCE(sb.qty_available, 0) > 0');
  if (!includeInactive) conditions.push('p.active = true');
  const where =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await query(`
    SELECT
      p.id AS product_id,
      p.sku,
      p.name,
      p.category,
      p.base_unit,
      p.stock_minimo,
      p.punto_reorden,
      p.active,
      COALESCE(sb.qty_available, 0) AS qty_available,
      COALESCE((
        SELECT SUM(qty_remaining * unit_cost_real)
        FROM stock_lots
        WHERE product_id = p.id AND qty_remaining > 0
      ), 0) AS total_value,
      CASE
        WHEN COALESCE(sb.qty_available, 0) <= 0 THEN 'zero'
        WHEN COALESCE(sb.qty_available, 0) < p.stock_minimo THEN 'low'
        WHEN COALESCE(sb.qty_available, 0) < p.punto_reorden THEN 'reorder'
        ELSE 'ok'
      END AS stock_status
    FROM products p
    LEFT JOIN stock_balances sb ON sb.product_id = p.id
    ${where}
    ORDER BY p.name ASC
  `);

  const items = rows.map((r) => {
    const qty = Number(r.qty_available) || 0;
    const value = Number(r.total_value) || 0;
    return {
      product_id: Number(r.product_id),
      sku: r.sku,
      name: r.name,
      category: r.category,
      base_unit: r.base_unit,
      qty_available: ROUND4(qty),
      stock_minimo: ROUND4(r.stock_minimo),
      punto_reorden: ROUND4(r.punto_reorden),
      stock_status: r.stock_status,
      avg_cost: qty > 0 ? ROUND4(value / qty) : 0,
      total_value: ROUND4(value),
      active: r.active,
    };
  });

  const byCatMap = new Map();
  let totalUnits = 0;
  let totalValue = 0;
  let lowCount = 0;
  let zeroCount = 0;

  for (const it of items) {
    totalUnits += it.qty_available;
    totalValue += it.total_value;
    if (it.stock_status === 'low') lowCount++;
    if (it.stock_status === 'zero') zeroCount++;

    const cat = it.category || '(sin categoría)';
    if (!byCatMap.has(cat)) {
      byCatMap.set(cat, { category: cat, products: 0, units: 0, value: 0 });
    }
    const c = byCatMap.get(cat);
    c.products++;
    c.units += it.qty_available;
    c.value += it.total_value;
  }

  const byCategory = Array.from(byCatMap.values())
    .map((c) => ({
      category: c.category,
      products: c.products,
      units: ROUND4(c.units),
      value: ROUND4(c.value),
    }))
    .sort((a, b) => b.value - a.value);

  return {
    generated_at: new Date().toISOString(),
    filters: { includeZero, includeInactive },
    summary: {
      total_products: items.length,
      total_units: ROUND4(totalUnits),
      total_value: ROUND4(totalValue),
      low_stock_count: lowCount,
      out_of_stock_count: zeroCount,
      by_category: byCategory,
    },
    items,
  };
};

// ============================================================
// Reporte de Kardex
// ============================================================

/**
 * @param {{ product_id: number, fecha_desde?: string|null, fecha_hasta?: string|null }} opts
 */
export const getKardexReport = async ({
  product_id,
  fecha_desde = null,
  fecha_hasta = null,
}) => {
  const productResult = await query(
    'SELECT id, sku, name, base_unit FROM products WHERE id = $1',
    [product_id],
  );
  if (productResult.rows.length === 0) {
    throw new AppError(`Producto ${product_id} no encontrado`, {
      status: 404,
      code: 'PRODUCT_NOT_FOUND',
      details: { product_id },
    });
  }
  const product = productResult.rows[0];

  // Opening balance (antes de fecha_desde)
  let openingBalance = 0;
  if (fecha_desde) {
    const openResult = await query(
      `SELECT COALESCE(SUM(
         CASE WHEN tipo IN ('compra', 'ajuste_positivo', 'devolucion_cliente') THEN qty_base
              WHEN tipo IN ('venta', 'merma', 'ajuste_negativo', 'devolucion_proveedor') THEN -qty_base
              ELSE 0 END
       ), 0)::numeric AS balance
       FROM movements
       WHERE product_id = $1 AND created_at < $2::date`,
      [product_id, fecha_desde],
    );
    openingBalance = Number(openResult.rows[0].balance) || 0;
  }

  // Movements in range
  const conditions = ['m.product_id = $1'];
  const params = [product_id];
  let i = 2;
  if (fecha_desde) {
    conditions.push(`m.created_at >= $${i++}::date`);
    params.push(fecha_desde);
  }
  if (fecha_hasta) {
    conditions.push(`m.created_at < $${i++}::date + INTERVAL '1 day'`);
    params.push(fecha_hasta);
  }

  const { rows } = await query(
    `SELECT
       m.id, m.created_at, m.tipo, m.qty_base, m.unit_cost, m.total_cost,
       m.reference_type, m.reference_id, m.notes,
       u.id AS user_id, u.email AS user_email, u.nombre AS user_nombre
     FROM movements m
     JOIN users u ON u.id = m.created_by
     WHERE ${conditions.join(' AND ')}
     ORDER BY m.created_at ASC, m.id ASC`,
    params,
  );

  let running = openingBalance;
  let totalIn = 0;
  let totalOut = 0;
  const movements = rows.map((m) => {
    const qty = Number(m.qty_base) || 0;
    const isEntrada = ENTRADAS.has(m.tipo);
    const delta = isEntrada ? qty : -qty;
    running += delta;
    if (isEntrada) totalIn += qty;
    else totalOut += qty;

    return {
      id: Number(m.id),
      created_at: m.created_at,
      tipo: m.tipo,
      qty_base: ROUND4(qty),
      unit_cost: m.unit_cost !== null ? ROUND4(m.unit_cost) : null,
      total_cost: m.total_cost !== null ? ROUND4(m.total_cost) : null,
      reference_type: m.reference_type,
      reference_id: m.reference_id !== null ? Number(m.reference_id) : null,
      notes: m.notes,
      user: {
        id: Number(m.user_id),
        email: m.user_email,
        nombre: m.user_nombre,
      },
      running_balance: ROUND4(running),
    };
  });

  return {
    generated_at: new Date().toISOString(),
    filters: { fecha_desde, fecha_hasta },
    product: {
      id: Number(product.id),
      sku: product.sku,
      name: product.name,
      base_unit: product.base_unit,
    },
    summary: {
      opening_balance: ROUND4(openingBalance),
      closing_balance: ROUND4(running),
      total_in: ROUND4(totalIn),
      total_out: ROUND4(totalOut),
      total_movements: movements.length,
    },
    movements,
  };
};

// ============================================================
// Reporte de Compras
// ============================================================

/**
 * @param {{ fecha_desde?: string|null, fecha_hasta?: string|null, supplier_rif?: string|null }} opts
 */
export const getPurchasesReport = async ({
  fecha_desde = null,
  fecha_hasta = null,
  supplier_rif = null,
} = {}) => {
  const conditions = [];
  const params = [];
  let i = 1;
  if (fecha_desde) {
    conditions.push(`p.issue_date >= $${i++}::date`);
    params.push(fecha_desde);
  }
  if (fecha_hasta) {
    conditions.push(`p.issue_date <= $${i++}::date`);
    params.push(fecha_hasta);
  }
  if (supplier_rif) {
    conditions.push(`p.supplier_rif = $${i++}`);
    params.push(supplier_rif);
  }
  const where =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await query(
    `SELECT
       p.id, p.issue_date, p.supplier_legal_name, p.supplier_rif,
       p.invoice_number, p.control_number,
       p.subtotal_base, p.iva_total, p.freight_cost, p.total,
       p.currency_code, p.created_at,
       (SELECT COUNT(*) FROM purchase_items WHERE purchase_id = p.id)::int AS items_count
     FROM purchases p
     ${where}
     ORDER BY p.issue_date DESC, p.id DESC`,
    params,
  );

  const items = rows.map((p) => ({
    id: Number(p.id),
    issue_date: p.issue_date,
    supplier_legal_name: p.supplier_legal_name,
    supplier_rif: p.supplier_rif,
    invoice_number: p.invoice_number,
    control_number: p.control_number,
    subtotal_base: ROUND4(p.subtotal_base),
    iva_total: ROUND4(p.iva_total),
    freight_cost: ROUND4(p.freight_cost),
    total: ROUND4(p.total),
    currency_code: p.currency_code,
    items_count: Number(p.items_count) || 0,
    created_at: p.created_at,
  }));

  let totalSubtotal = 0;
  let totalIva = 0;
  let totalFreight = 0;
  let totalAmount = 0;
  const bySupMap = new Map();

  for (const it of items) {
    totalSubtotal += it.subtotal_base;
    totalIva += it.iva_total;
    totalFreight += it.freight_cost;
    totalAmount += it.total;

    const key = it.supplier_rif;
    if (!bySupMap.has(key)) {
      bySupMap.set(key, {
        supplier_rif: key,
        supplier_legal_name: it.supplier_legal_name,
        count: 0,
        total: 0,
      });
    }
    const s = bySupMap.get(key);
    s.count++;
    s.total += it.total;
  }

  const bySupplier = Array.from(bySupMap.values())
    .map((s) => ({ ...s, total: ROUND4(s.total) }))
    .sort((a, b) => b.total - a.total);

  return {
    generated_at: new Date().toISOString(),
    filters: { fecha_desde, fecha_hasta, supplier_rif },
    summary: {
      total_purchases: items.length,
      total_subtotal_base: ROUND4(totalSubtotal),
      total_iva: ROUND4(totalIva),
      total_freight: ROUND4(totalFreight),
      total_amount: ROUND4(totalAmount),
      by_supplier: bySupplier,
    },
    items,
  };
};

// ============================================================
// Reporte de Ventas
// ============================================================

/**
 * @param {{ fecha_desde?: string|null, fecha_hasta?: string|null, customer_id?: number|null }} opts
 */
export const getSalesReport = async ({
  fecha_desde = null,
  fecha_hasta = null,
  customer_id = null,
} = {}) => {
  const conditions = [];
  const params = [];
  let i = 1;
  if (fecha_desde) {
    conditions.push(`s.created_at >= $${i++}::date`);
    params.push(fecha_desde);
  }
  if (fecha_hasta) {
    conditions.push(`s.created_at < $${i++}::date + INTERVAL '1 day'`);
    params.push(fecha_hasta);
  }
  if (customer_id) {
    conditions.push(`s.customer_id = $${i++}`);
    params.push(customer_id);
  }
  const where =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await query(
    `SELECT
       s.id, s.created_at, s.customer_id,
       s.subtotal, s.discount, s.total,
       s.costo_peps_total, s.margen, s.currency_code,
       c.name AS customer_name
     FROM sales s
     LEFT JOIN customers c ON c.id = s.customer_id
     ${where}
     ORDER BY s.created_at DESC, s.id DESC`,
    params,
  );

  const items = rows.map((s) => ({
    id: Number(s.id),
    created_at: s.created_at,
    customer_id: s.customer_id !== null ? Number(s.customer_id) : null,
    customer_name: s.customer_name,
    subtotal: ROUND4(s.subtotal),
    discount: ROUND4(s.discount),
    total: ROUND4(s.total),
    costo_peps_total: ROUND4(s.costo_peps_total),
    margen: ROUND4(s.margen),
    currency_code: s.currency_code,
  }));

  let totalSubtotal = 0;
  let totalDiscount = 0;
  let totalAmount = 0;
  let totalCostoPeps = 0;
  let totalMargen = 0;
  for (const it of items) {
    totalSubtotal += it.subtotal;
    totalDiscount += it.discount;
    totalAmount += it.total;
    totalCostoPeps += it.costo_peps_total;
    totalMargen += it.margen;
  }
  const margenPct =
    totalAmount > 0 ? ROUND1((totalMargen / totalAmount) * 100) : 0;

  const byDayRows = await query(
    `SELECT
       DATE(s.created_at) AS fecha,
       COUNT(*)::int AS count,
       COALESCE(SUM(s.total), 0)::numeric AS total,
       COALESCE(SUM(s.margen), 0)::numeric AS margen
     FROM sales s
     ${where}
     GROUP BY DATE(s.created_at)
     ORDER BY fecha ASC`,
    params,
  );
  const byDay = byDayRows.rows.map((r) => ({
    fecha: r.fecha,
    count: Number(r.count) || 0,
    total: ROUND4(r.total),
    margen: ROUND4(r.margen),
  }));

  const byProdRows = await query(
    `SELECT
       si.product_id, p.sku, p.name,
       SUM(si.qty_base)::numeric AS qty_sold,
       SUM(si.subtotal)::numeric AS total,
       SUM(si.costo_peps)::numeric AS costo_peps,
       SUM(si.subtotal - si.costo_peps)::numeric AS margen
     FROM sale_items si
     JOIN sales s ON s.id = si.sale_id
     JOIN products p ON p.id = si.product_id
     ${where}
     GROUP BY si.product_id, p.sku, p.name
     ORDER BY total DESC`,
    params,
  );
  const byProduct = byProdRows.rows.map((r) => ({
    product_id: Number(r.product_id),
    sku: r.sku,
    name: r.name,
    qty_sold: ROUND4(r.qty_sold),
    total: ROUND4(r.total),
    costo_peps: ROUND4(r.costo_peps),
    margen: ROUND4(r.margen),
  }));

  return {
    generated_at: new Date().toISOString(),
    filters: { fecha_desde, fecha_hasta, customer_id },
    summary: {
      total_sales: items.length,
      total_subtotal: ROUND4(totalSubtotal),
      total_discount: ROUND4(totalDiscount),
      total_amount: ROUND4(totalAmount),
      total_costo_peps: ROUND4(totalCostoPeps),
      total_margen: ROUND4(totalMargen),
      margen_pct: margenPct,
      by_day: byDay,
      by_product: byProduct,
    },
    items,
  };
};

export default {
  getStockReport,
  getKardexReport,
  getPurchasesReport,
  getSalesReport,
};
