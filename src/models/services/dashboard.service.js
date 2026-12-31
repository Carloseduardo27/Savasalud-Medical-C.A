/**
 * @file /src/models/services/dashboard.service.js
 * @description Agregaciones del dashboard ejecutivo. Solo lectura.
 * KPIs del negocio + chart de productos sin movimiento + series temporales.
 *
 * Todas las queries corren en paralelo vía Promise.all.
 */

import { query } from '../../config/db.js';

const RANGE_MAP = { '7d': 7, '30d': 30, '90d': 90 };

/**
 * Convierte '7d' → 7, '30d' → 30, '90d' → 90. Default 30.
 * @param {string} range
 * @returns {number}
 */
export const parseRange = (range) => {
  return RANGE_MAP[range] || 30;
};

/**
 * Calcula % de cambio vs período anterior.
 * @param {number|string} current
 * @param {number|string} previous
 * @returns {number}
 */
export const deltaPct = (current, previous) => {
  const c = Number(current) || 0;
  const p = Number(previous) || 0;
  if (p === 0) return c > 0 ? 100 : 0;
  return Math.round(((c - p) / p) * 1000) / 10;
};

// ============================================================
// Queries individuales
// ============================================================

const getVentasHoy = async () => {
  const { rows } = await query(`
    SELECT COUNT(*)::int AS count,
           COALESCE(SUM(total), 0)::numeric AS total,
           COALESCE(SUM(margen), 0)::numeric AS margen
    FROM sales
    WHERE created_at >= CURRENT_DATE
  `);
  return rows[0];
};

const getVentasAyer = async () => {
  const { rows } = await query(`
    SELECT COUNT(*)::int AS count,
           COALESCE(SUM(total), 0)::numeric AS total
    FROM sales
    WHERE created_at >= CURRENT_DATE - INTERVAL '1 day'
      AND created_at < CURRENT_DATE
  `);
  return rows[0];
};

const getVentasPeriodo = async (days) => {
  const { rows } = await query(
    `SELECT COUNT(*)::int AS count,
            COALESCE(SUM(total), 0)::numeric AS total,
            COALESCE(SUM(margen), 0)::numeric AS margen
     FROM sales
     WHERE created_at >= NOW() - $1::int * INTERVAL '1 day'`,
    [days],
  );
  return rows[0];
};

const getVentasPeriodoAnterior = async (days) => {
  const { rows } = await query(
    `SELECT COUNT(*)::int AS count,
            COALESCE(SUM(total), 0)::numeric AS total
     FROM sales
     WHERE created_at >= NOW() - $1::int * INTERVAL '1 day'
       AND created_at < NOW() - $2::int * INTERVAL '1 day'`,
    [days * 2, days],
  );
  return rows[0];
};

const getStockCritico = async () => {
  const { rows } = await query(`
    SELECT COUNT(*) OVER () AS total_count,
           p.id AS product_id,
           p.sku,
           p.name,
           COALESCE(sb.qty_available, 0) AS qty_available,
           p.punto_reorden
    FROM products p
    LEFT JOIN stock_balances sb ON sb.product_id = p.id
    WHERE p.active = true
      AND p.punto_reorden > 0
      AND COALESCE(sb.qty_available, 0) <= p.punto_reorden
    ORDER BY (p.punto_reorden - COALESCE(sb.qty_available, 0)) DESC
    LIMIT 5
  `);

  const count = rows.length > 0 ? Number(rows[0].total_count) : 0;
  const items = rows.map((r) => ({
    product_id: Number(r.product_id),
    sku: r.sku,
    name: r.name,
    qty_available: Number(r.qty_available),
    punto_reorden: Number(r.punto_reorden),
  }));

  return { count, items };
};

const getProductosSinMovimiento = async (days) => {
  const { rows } = await query(
    `SELECT p.id AS product_id,
            p.sku,
            p.name,
            p.category,
            COALESCE(sb.qty_available, 0) AS qty_available,
            COALESCE((
              SELECT SUM(qty_remaining * unit_cost_real)
              FROM stock_lots
              WHERE product_id = p.id AND qty_remaining > 0
            ), 0) AS money_stuck,
            (SELECT MAX(s.created_at) FROM sale_items si
             JOIN sales s ON s.id = si.sale_id
             WHERE si.product_id = p.id) AS last_sale_at,
            p.created_at AS product_created_at
     FROM products p
     LEFT JOIN stock_balances sb ON sb.product_id = p.id
     WHERE p.active = true
       AND COALESCE(sb.qty_available, 0) > 0
       AND NOT EXISTS (
         SELECT 1 FROM sale_items si
         JOIN sales s ON s.id = si.sale_id
         WHERE si.product_id = p.id
           AND s.created_at >= NOW() - $1::int * INTERVAL '1 day'
       )
     ORDER BY money_stuck DESC
     LIMIT 10`,
    [days],
  );

  return rows.map((p) => {
    const lastSale = p.last_sale_at ? new Date(p.last_sale_at) : null;
    const created = p.product_created_at
      ? new Date(p.product_created_at)
      : null;
    const referenceDate = lastSale || created || new Date();
    const daysWithoutSale = Math.max(
      0,
      Math.floor(
        (Date.now() - referenceDate.getTime()) / (1000 * 60 * 60 * 24),
      ),
    );

    return {
      product_id: Number(p.product_id),
      sku: p.sku,
      name: p.name,
      category: p.category,
      qty_available: Number(p.qty_available),
      money_stuck: Number(p.money_stuck),
      last_sale_at: p.last_sale_at,
      days_without_sale: daysWithoutSale,
    };
  });
};

const getVentasPorDia = async (days) => {
  const { rows } = await query(
    `WITH date_series AS (
       SELECT generate_series(
         CURRENT_DATE - ($1::int - 1) * INTERVAL '1 day',
         CURRENT_DATE,
         INTERVAL '1 day'
       )::date AS fecha
     )
     SELECT
       ds.fecha,
       COALESCE(SUM(s.total), 0)::numeric AS total,
       COALESCE(SUM(s.margen), 0)::numeric AS margen
     FROM date_series ds
     LEFT JOIN sales s ON s.created_at::date = ds.fecha
     GROUP BY ds.fecha
     ORDER BY ds.fecha ASC`,
    [days],
  );

  return rows.map((r) => ({
    fecha: r.fecha,
    total: Number(r.total) || 0,
    margen: Number(r.margen) || 0,
  }));
};

// ============================================================
// Orquestador
// ============================================================

/**
 * Devuelve el dashboard completo: KPIs + chart productos sin movimiento + series.
 * @param {string} [range='30d'] — '7d' | '30d' | '90d'
 */
export const getDashboard = async (range = '30d') => {
  const days = parseRange(range);

  const [
    hoy,
    ayer,
    periodo,
    periodoAnterior,
    stockCritico,
    sinMovimiento,
    porDia,
  ] = await Promise.all([
    getVentasHoy(),
    getVentasAyer(),
    getVentasPeriodo(days),
    getVentasPeriodoAnterior(days),
    getStockCritico(),
    getProductosSinMovimiento(days),
    getVentasPorDia(days),
  ]);

  const margenPct =
    Number(periodo.total) > 0
      ? Math.round((Number(periodo.margen) / Number(periodo.total)) * 1000) / 10
      : 0;

  return {
    kpis: {
      ventas_hoy: {
        count: Number(hoy.count) || 0,
        total: Number(hoy.total) || 0,
        margen: Number(hoy.margen) || 0,
        delta_pct: deltaPct(hoy.total, ayer.total),
      },
      ventas_mes: {
        count: Number(periodo.count) || 0,
        total: Number(periodo.total) || 0,
        margen: Number(periodo.margen) || 0,
        delta_pct: deltaPct(periodo.total, periodoAnterior.total),
      },
      margen_mes_pct: margenPct,
      stock_critico: stockCritico,
    },
    chart_productos_sin_movimiento: sinMovimiento,
    series_ventas_por_dia: porDia,
    range_days: days,
  };
};

export default { getDashboard, parseRange, deltaPct };
