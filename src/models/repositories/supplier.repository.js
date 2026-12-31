/**
 * @file /src/models/repositories/supplier.repository.js
 * @description Persistencia de proveedores.
 */

import { query as poolQuery } from '../../config/db.js';

const exec = (client, text, params) =>
  client ? client.query(text, params) : poolQuery(text, params);

const ALLOWED_UPDATE_FIELDS = [
  'legal_name',
  'rif',
  'address',
  'phone',
  'email',
  'contact_name',
];

export const create = async (
  { legal_name, rif, address, phone, email, contact_name },
  client = null,
) => {
  const { rows } = await exec(
    client,
    `INSERT INTO suppliers (legal_name, rif, address, phone, email, contact_name)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [legal_name, rif, address, phone, email, contact_name],
  );
  return rows[0];
};

export const findById = async (id, client = null) => {
  const { rows } = await exec(
    client,
    'SELECT * FROM suppliers WHERE id = $1 LIMIT 1',
    [id],
  );
  return rows[0] || null;
};

export const findByRif = async (rif, excludeId = null, client = null) => {
  const sql = excludeId
    ? 'SELECT id, rif, legal_name FROM suppliers WHERE rif = $1 AND id != $2 LIMIT 1'
    : 'SELECT id, rif, legal_name FROM suppliers WHERE rif = $1 LIMIT 1';
  const params = excludeId ? [rif, excludeId] : [rif];
  const { rows } = await exec(client, sql, params);
  return rows[0] || null;
};

const buildListQuery = ({ search, active, includeInactive }) => {
  const conditions = [];
  const params = [];
  let i = 1;

  const includeInactiveBool =
    includeInactive === true || includeInactive === 'true';
  const activeBool = active === true || active === 'true';
  const inactiveBool = active === false || active === 'false';

  if (!includeInactiveBool) {
    conditions.push('active = true');
  } else if (activeBool) {
    conditions.push('active = true');
  } else if (inactiveBool) {
    conditions.push('active = false');
  }

  if (search) {
    conditions.push(
      `(legal_name ILIKE $${i} OR rif ILIKE $${i} OR email ILIKE $${i} OR contact_name ILIKE $${i})`,
    );
    params.push(`%${search}%`);
    i++;
  }

  const where =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return { where, params, nextIndex: i };
};

export const list = async ({
  active,
  includeInactive,
  search,
  page = 1,
  limit = 20,
}) => {
  const { where, params, nextIndex } = buildListQuery({
    active,
    includeInactive,
    search,
  });

  const countResult = await poolQuery(
    `SELECT COUNT(1)::int AS total FROM suppliers ${where}`,
    params,
  );
  const total = countResult.rows[0].total;

  const offset = (page - 1) * limit;
  const dataParams = [...params, limit, offset];
  const dataResult = await poolQuery(
    `SELECT * FROM suppliers ${where} ORDER BY legal_name ASC LIMIT $${nextIndex} OFFSET $${nextIndex + 1}`,
    dataParams,
  );

  return { data: dataResult.rows, meta: { page, limit, total } };
};

export const update = async (id, fields, client = null) => {
  const sets = [];
  const params = [];
  let i = 1;

  for (const field of ALLOWED_UPDATE_FIELDS) {
    if (fields[field] !== undefined) {
      sets.push(`${field} = $${i++}`);
      params.push(fields[field]);
    }
  }

  if (sets.length === 0) {
    return findById(id, client);
  }

  params.push(id);
  const sql = `UPDATE suppliers SET ${sets.join(', ')} WHERE id = $${i} RETURNING *`;
  const { rows } = await exec(client, sql, params);
  return rows[0] || null;
};

export const softDelete = async (id, client = null) => {
  const { rowCount } = await exec(
    client,
    'UPDATE suppliers SET active = false WHERE id = $1 AND active = true',
    [id],
  );
  return rowCount;
};

export default {
  create,
  findById,
  findByRif,
  list,
  update,
  softDelete,
};
