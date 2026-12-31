/**
 * @file /src/models/repositories/purchase.repository.js
 * @description Persistencia de compras.
 */

import { query as poolQuery } from '../../config/db.js';

const exec = (client, text, params) =>
  client ? client.query(text, params) : poolQuery(text, params);

export const create = async (
  {
    supplier_id,
    supplier_legal_name,
    supplier_rif,
    invoice_number,
    control_number,
    issue_date,
    warehouse_id,
    freight_cost,
    subtotal_base,
    iva_total,
    total,
    currency_code,
    exchange_rate,
    status,
    created_by,
  },
  client = null,
) => {
  const { rows } = await exec(
    client,
    `INSERT INTO purchases (
       supplier_id, supplier_legal_name, supplier_rif, invoice_number,
       control_number, issue_date, warehouse_id, freight_cost,
       subtotal_base, iva_total, total, currency_code, exchange_rate,
       status, created_by
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
     RETURNING *`,
    [
      supplier_id,
      supplier_legal_name,
      supplier_rif,
      invoice_number,
      control_number,
      issue_date,
      warehouse_id,
      freight_cost,
      subtotal_base,
      iva_total,
      total,
      currency_code,
      exchange_rate,
      status,
      created_by,
    ],
  );
  return rows[0];
};

export const findById = async (id, client = null) => {
  const { rows } = await exec(
    client,
    'SELECT * FROM purchases WHERE id = $1 LIMIT 1',
    [id],
  );
  return rows[0] || null;
};

export const findBySupplierInvoice = async (
  supplierRif,
  invoiceNumber,
  client = null,
) => {
  const { rows } = await exec(
    client,
    'SELECT id FROM purchases WHERE supplier_rif = $1 AND invoice_number = $2 LIMIT 1',
    [supplierRif, invoiceNumber],
  );
  return rows[0] || null;
};

export const list = async ({
  supplier_id,
  supplier_rif,
  invoice_number,
  fecha_desde,
  fecha_hasta,
  page = 1,
  limit = 20,
}) => {
  const conditions = [];
  const params = [];
  let i = 1;

  if (supplier_id !== undefined && supplier_id !== null && supplier_id !== '') {
    conditions.push(`supplier_id = $${i++}`);
    params.push(Number(supplier_id));
  }
  if (supplier_rif) {
    conditions.push(`supplier_rif ILIKE $${i++}`);
    params.push(`%${supplier_rif}%`);
  }
  if (invoice_number) {
    conditions.push(`invoice_number ILIKE $${i++}`);
    params.push(`%${invoice_number}%`);
  }
  if (fecha_desde) {
    conditions.push(`issue_date >= $${i++}`);
    params.push(fecha_desde);
  }
  if (fecha_hasta) {
    conditions.push(`issue_date <= $${i++}`);
    params.push(fecha_hasta);
  }

  const where =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const countResult = await poolQuery(
    `SELECT COUNT(1)::int AS total FROM purchases ${where}`,
    params,
  );
  const total = countResult.rows[0].total;

  const offset = (page - 1) * limit;
  const dataParams = [...params, limit, offset];
  const dataResult = await poolQuery(
    `SELECT * FROM purchases ${where} ORDER BY created_at DESC, id DESC LIMIT $${i} OFFSET $${i + 1}`,
    dataParams,
  );

  return { data: dataResult.rows, meta: { page, limit, total } };
};

export default { create, findById, findBySupplierInvoice, list };
