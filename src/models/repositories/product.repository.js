/**
 * @file /src/models/repositories/product.repository.js
 * @description Persistencia de productos.
 */

import { query as poolQuery } from '../../config/db.js';

const exec = (client, text, params) =>
  client ? client.query(text, params) : poolQuery(text, params);

const ALLOWED_UPDATE_FIELDS = [
  'sku',
  'barcode',
  'name',
  'description',
  'category',
  'base_unit',
  'stock_minimo',
  'punto_reorden',
];

export const create = async (
  {
    sku,
    barcode,
    name,
    description,
    category,
    base_unit,
    stock_minimo,
    punto_reorden,
  },
  client = null,
) => {
  const { rows } = await exec(
    client,
    `INSERT INTO products (sku, barcode, name, description, category, base_unit, stock_minimo, punto_reorden)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      sku,
      barcode,
      name,
      description,
      category,
      base_unit,
      stock_minimo,
      punto_reorden,
    ],
  );
  return rows[0];
};

export const findById = async (id, client = null) => {
  const { rows } = await exec(
    client,
    'SELECT * FROM products WHERE id = $1 LIMIT 1',
    [id],
  );
  return rows[0] || null;
};

export const findBySku = async (sku, excludeId = null, client = null) => {
  const sql = excludeId
    ? 'SELECT id, sku, name FROM products WHERE sku = $1 AND id != $2 LIMIT 1'
    : 'SELECT id, sku, name FROM products WHERE sku = $1 LIMIT 1';
  const params = excludeId ? [sku, excludeId] : [sku];
  const { rows } = await exec(client, sql, params);
  return rows[0] || null;
};

export const findByBarcode = async (
  barcode,
  excludeId = null,
  client = null,
) => {
  const sql = excludeId
    ? 'SELECT id, sku, barcode, name FROM products WHERE barcode = $1 AND id != $2 LIMIT 1'
    : 'SELECT id, sku, barcode, name FROM products WHERE barcode = $1 LIMIT 1';
  const params = excludeId ? [barcode, excludeId] : [barcode];
  const { rows } = await exec(client, sql, params);
  return rows[0] || null;
};

const buildListQuery = ({ category, active, includeInactive, search }) => {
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

  if (category) {
    conditions.push(`category = $${i++}`);
    params.push(category);
  }

  if (search) {
    conditions.push(
      `(name ILIKE $${i} OR sku ILIKE $${i} OR barcode ILIKE $${i})`,
    );
    params.push(`%${search}%`);
    i++;
  }

  const where =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return { where, params, nextIndex: i };
};

export const list = async ({
  category,
  active,
  includeInactive,
  search,
  page = 1,
  limit = 20,
}) => {
  const { where, params, nextIndex } = buildListQuery({
    category,
    active,
    includeInactive,
    search,
  });

  const countResult = await poolQuery(
    `SELECT COUNT(1)::int AS total FROM products ${where}`,
    params,
  );
  const total = countResult.rows[0].total;

  const offset = (page - 1) * limit;
  const dataParams = [...params, limit, offset];
  const dataResult = await poolQuery(
    `SELECT * FROM products ${where} ORDER BY name ASC LIMIT $${nextIndex} OFFSET $${nextIndex + 1}`,
    dataParams,
  );

  return { data: dataResult.rows, meta: { page, limit, total } };
};

export const updateWithVersion = async (
  id,
  expectedVersion,
  fields,
  client = null,
) => {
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
    // No fields to update - return current
    return findById(id, client);
  }

  sets.push('version = version + 1');
  const idParam = i;
  const versionParam = i + 1;
  params.push(id, expectedVersion);

  const sql = `
    UPDATE products
    SET ${sets.join(', ')}
    WHERE id = $${idParam} AND version = $${versionParam}
    RETURNING *
  `;
  const { rows } = await exec(client, sql, params);
  return rows[0] || null;
};

export const softDelete = async (id, client = null) => {
  const { rowCount } = await exec(
    client,
    'UPDATE products SET active = false WHERE id = $1 AND active = true',
    [id],
  );
  return rowCount;
};

export default {
  create,
  findById,
  findBySku,
  findByBarcode,
  list,
  updateWithVersion,
  softDelete,
};
