/**
 * @file /src/models/repositories/sale.repository.js
 * @description Persistencia de ventas.
 */

import { query as poolQuery } from '../../config/db.js';

const exec = (client, text, params) =>
  client ? client.query(text, params) : poolQuery(text, params);

export const create = async (
  {
    customer_id,
    warehouse_id,
    subtotal,
    discount,
    total,
    costo_peps_total,
    margen,
    currency_code,
    notes,
    created_by,
  },
  client = null,
) => {
  const { rows } = await exec(
    client,
    `INSERT INTO sales (
       customer_id, warehouse_id, subtotal, discount, total,
       costo_peps_total, margen, currency_code, notes, created_by
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     RETURNING *`,
    [
      customer_id,
      warehouse_id,
      subtotal,
      discount,
      total,
      costo_peps_total,
      margen,
      currency_code,
      notes,
      created_by,
    ],
  );
  return rows[0];
};

export const findById = async (id, client = null) => {
  const { rows } = await exec(
    client,
    'SELECT * FROM sales WHERE id = $1 LIMIT 1',
    [id],
  );
  return rows[0] || null;
};

export const list = async ({
  customer_id,
  fecha_desde,
  fecha_hasta,
  page = 1,
  limit = 20,
}) => {
  const conditions = [];
  const params = [];
  let i = 1;

  if (customer_id !== undefined && customer_id !== null && customer_id !== '') {
    conditions.push(`customer_id = $${i++}`);
    params.push(Number(customer_id));
  }
  if (fecha_desde) {
    conditions.push(`created_at >= $${i++}::date`);
    params.push(fecha_desde);
  }
  if (fecha_hasta) {
    conditions.push(`created_at < ($${i++}::date + INTERVAL '1 day')`);
    params.push(fecha_hasta);
  }

  const where =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const countResult = await poolQuery(
    `SELECT COUNT(1)::int AS total FROM sales ${where}`,
    params,
  );
  const total = countResult.rows[0].total;

  const offset = (page - 1) * limit;
  const dataParams = [...params, limit, offset];
  const dataResult = await poolQuery(
    `SELECT * FROM sales ${where} ORDER BY created_at DESC, id DESC LIMIT $${i} OFFSET $${i + 1}`,
    dataParams,
  );

  return { data: dataResult.rows, meta: { page, limit, total } };
};

export default { create, findById, list };
