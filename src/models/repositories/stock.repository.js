/**
 * @file /src/models/repositories/stock.repository.js
 * @description Solo lectura de stock derivado (stock_balances) + movimientos.
 * Regla §4.1: el stock no se escribe manualmente, solo se lee.
 */

import { query as poolQuery } from '../../config/db.js';

export const listBalances = async ({
  category,
  warehouse_id,
  search,
  includeZero,
  includeInactive,
  page = 1,
  limit = 20,
}) => {
  const conditions = [];
  const params = [];
  let i = 1;

  if (!includeInactive) conditions.push('p.active = true');

  if (category) {
    conditions.push(`p.category = $${i++}`);
    params.push(category);
  }

  if (search) {
    conditions.push(
      `(p.name ILIKE $${i} OR p.sku ILIKE $${i} OR p.barcode ILIKE $${i})`,
    );
    params.push(`%${search}%`);
    i++;
  }

  let warehouseJoin = '';
  if (
    warehouse_id !== undefined &&
    warehouse_id !== null &&
    warehouse_id !== ''
  ) {
    warehouseJoin = `AND sb.warehouse_id = $${i++}`;
    params.push(Number(warehouse_id));
  }

  const where =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const having = includeZero
    ? ''
    : 'HAVING COALESCE(SUM(sb.qty_available), 0) > 0';

  const countResult = await poolQuery(
    `SELECT COUNT(*)::int AS total FROM (
       SELECT p.id
       FROM products p
       LEFT JOIN stock_balances sb ON sb.product_id = p.id ${warehouseJoin}
       ${where}
       GROUP BY p.id
       ${having}
     ) AS filtered`,
    params,
  );
  const total = countResult.rows[0].total;

  const offset = (page - 1) * limit;
  const dataParams = [...params, limit, offset];

  const dataResult = await poolQuery(
    `SELECT
       p.id AS product_id,
       p.sku,
       p.name,
       p.category,
       p.base_unit,
       p.stock_minimo::numeric AS stock_minimo,
       p.punto_reorden::numeric AS punto_reorden,
       p.active,
       COALESCE(SUM(sb.qty_available), 0)::numeric AS qty_available
     FROM products p
     LEFT JOIN stock_balances sb ON sb.product_id = p.id ${warehouseJoin}
     ${where}
     GROUP BY p.id
     ${having}
     ORDER BY p.name ASC, p.id ASC
     LIMIT $${i} OFFSET $${i + 1}`,
    dataParams,
  );

  return { data: dataResult.rows, meta: { page, limit, total } };
};

export const findProductById = async (productId) => {
  const { rows } = await poolQuery(
    'SELECT id, sku, name, base_unit, active FROM products WHERE id = $1 LIMIT 1',
    [productId],
  );
  return rows[0] || null;
};

export const listMovements = async ({
  productId,
  fecha_desde,
  fecha_hasta,
  tipo,
  page = 1,
  limit = 50,
}) => {
  const conditions = ['product_id = $1'];
  const params = [productId];
  let i = 2;

  if (fecha_desde) {
    conditions.push(`created_at >= $${i++}::date`);
    params.push(fecha_desde);
  }
  if (fecha_hasta) {
    conditions.push(`created_at < ($${i++}::date + INTERVAL '1 day')`);
    params.push(fecha_hasta);
  }
  if (tipo) {
    conditions.push(`tipo = $${i++}`);
    params.push(tipo);
  }

  const where = `WHERE ${conditions.join(' AND ')}`;

  const countResult = await poolQuery(
    `SELECT COUNT(*)::int AS total FROM movements ${where}`,
    params,
  );
  const total = countResult.rows[0].total;

  const offset = (page - 1) * limit;
  const dataParams = [...params, limit, offset];

  const dataResult = await poolQuery(
    `SELECT
       id, tipo, warehouse_id,
       qty_base::numeric AS qty_base,
       unit_cost::numeric AS unit_cost,
       total_cost::numeric AS total_cost,
       reference_type, reference_id, lot_id, notes,
       created_by, created_at
     FROM movements
     ${where}
     ORDER BY created_at DESC, id DESC
     LIMIT $${i} OFFSET $${i + 1}`,
    dataParams,
  );

  return { data: dataResult.rows, meta: { page, limit, total } };
};

export const listReorder = async ({ category, warehouse_id, search }) => {
  const conditions = ['p.active = true', 'p.punto_reorden > 0'];
  const params = [];
  let i = 1;

  if (category) {
    conditions.push(`p.category = $${i++}`);
    params.push(category);
  }

  if (search) {
    conditions.push(
      `(p.name ILIKE $${i} OR p.sku ILIKE $${i} OR p.barcode ILIKE $${i})`,
    );
    params.push(`%${search}%`);
    i++;
  }

  let warehouseJoin = '';
  if (
    warehouse_id !== undefined &&
    warehouse_id !== null &&
    warehouse_id !== ''
  ) {
    warehouseJoin = `AND sb.warehouse_id = $${i++}`;
    params.push(Number(warehouse_id));
  }

  const where = `WHERE ${conditions.join(' AND ')}`;

  const { rows } = await poolQuery(
    `SELECT
       p.id AS product_id,
       p.sku,
       p.name,
       p.base_unit,
       p.stock_minimo::numeric AS stock_minimo,
       p.punto_reorden::numeric AS punto_reorden,
       COALESCE(SUM(sb.qty_available), 0)::numeric AS qty_available
     FROM products p
     LEFT JOIN stock_balances sb ON sb.product_id = p.id ${warehouseJoin}
     ${where}
     GROUP BY p.id
     HAVING COALESCE(SUM(sb.qty_available), 0) < p.punto_reorden
     ORDER BY (p.punto_reorden - COALESCE(SUM(sb.qty_available), 0)) DESC, p.name ASC`,
    params,
  );

  return rows;
};

export default { listBalances, findProductById, listMovements, listReorder };
