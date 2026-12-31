/**
 * @file /src/models/repositories/productPresentation.repository.js
 * @description Persistencia de presentaciones de producto.
 */

import { query as poolQuery } from '../../config/db.js';

const exec = (client, text, params) =>
  client ? client.query(text, params) : poolQuery(text, params);

export const create = async ({ productId, name, factor }, client = null) => {
  const { rows } = await exec(
    client,
    'INSERT INTO product_presentations (product_id, name, factor) VALUES ($1, $2, $3) RETURNING *',
    [productId, name, factor],
  );
  return rows[0];
};

export const findByProductId = async (productId, client = null) => {
  const { rows } = await exec(
    client,
    'SELECT * FROM product_presentations WHERE product_id = $1 ORDER BY factor ASC, name ASC',
    [productId],
  );
  return rows;
};

export const findById = async (id, client = null) => {
  const { rows } = await exec(
    client,
    'SELECT * FROM product_presentations WHERE id = $1 LIMIT 1',
    [id],
  );
  return rows[0] || null;
};

export const findByProductAndName = async (
  productId,
  name,
  excludeId = null,
  client = null,
) => {
  const sql = excludeId
    ? 'SELECT id, product_id, name, factor FROM product_presentations WHERE product_id = $1 AND name = $2 AND id != $3 LIMIT 1'
    : 'SELECT id, product_id, name, factor FROM product_presentations WHERE product_id = $1 AND name = $2 LIMIT 1';
  const params = excludeId ? [productId, name, excludeId] : [productId, name];
  const { rows } = await exec(client, sql, params);
  return rows[0] || null;
};

export const update = async (id, fields, client = null) => {
  const sets = [];
  const params = [];
  let i = 1;

  if (fields.name !== undefined) {
    sets.push(`name = $${i++}`);
    params.push(fields.name);
  }
  if (fields.factor !== undefined) {
    sets.push(`factor = $${i++}`);
    params.push(fields.factor);
  }

  if (sets.length === 0) {
    return findById(id, client);
  }

  params.push(id);
  const sql = `UPDATE product_presentations SET ${sets.join(', ')} WHERE id = $${i} RETURNING *`;
  const { rows } = await exec(client, sql, params);
  return rows[0] || null;
};

export const deleteById = async (id, client = null) => {
  const { rowCount } = await exec(
    client,
    'DELETE FROM product_presentations WHERE id = $1',
    [id],
  );
  return rowCount;
};

export default {
  create,
  findByProductId,
  findById,
  findByProductAndName,
  update,
  deleteById,
};
