/**
 * @file /src/models/repositories/customer.repository.js
 * @description Persistencia de clientes.
 */

import { query as poolQuery } from '../../config/db.js';

const exec = (client, text, params) =>
  client ? client.query(text, params) : poolQuery(text, params);

const ALLOWED_UPDATE_FIELDS = ['name', 'rif', 'phone', 'email', 'address'];

export const create = async (
  { name, rif, phone, email, address },
  client = null,
) => {
  const { rows } = await exec(
    client,
    `INSERT INTO customers (name, rif, phone, email, address)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [name, rif, phone, email, address],
  );
  return rows[0];
};

export const findById = async (id, client = null) => {
  const { rows } = await exec(
    client,
    'SELECT * FROM customers WHERE id = $1 LIMIT 1',
    [id],
  );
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
      `(name ILIKE $${i} OR rif ILIKE $${i} OR email ILIKE $${i})`,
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
    `SELECT COUNT(1)::int AS total FROM customers ${where}`,
    params,
  );
  const total = countResult.rows[0].total;

  const offset = (page - 1) * limit;
  const dataParams = [...params, limit, offset];
  const dataResult = await poolQuery(
    `SELECT * FROM customers ${where} ORDER BY name ASC LIMIT $${nextIndex} OFFSET $${nextIndex + 1}`,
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
  const sql = `UPDATE customers SET ${sets.join(', ')} WHERE id = $${i} RETURNING *`;
  const { rows } = await exec(client, sql, params);
  return rows[0] || null;
};

export const softDelete = async (id, client = null) => {
  const { rowCount } = await exec(
    client,
    'UPDATE customers SET active = false WHERE id = $1 AND active = true',
    [id],
  );
  return rowCount;
};

export default {
  create,
  findById,
  list,
  update,
  softDelete,
};
