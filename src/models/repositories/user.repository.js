/**
 * @file /src/models/repositories/user.repository.js
 * @description Persistencia de usuarios. Acepta client opcional para transacciones.
 */

import { query as poolQuery } from '../../config/db.js';

const exec = (client, text, params) =>
  client ? client.query(text, params) : poolQuery(text, params);

export const findByEmail = async (email, client = null) => {
  const { rows } = await exec(
    client,
    'SELECT id, email, password_hash, nombre, rol, active FROM users WHERE email = $1 LIMIT 1',
    [email],
  );
  return rows[0] || null;
};

export const findById = async (id, client = null) => {
  const { rows } = await exec(
    client,
    'SELECT id, email, password_hash, nombre, rol, active FROM users WHERE id = $1 LIMIT 1',
    [id],
  );
  return rows[0] || null;
};

export const create = async (
  { email, passwordHash, nombre, rol = 'admin' },
  client = null,
) => {
  const { rows } = await exec(
    client,
    'INSERT INTO users (email, password_hash, nombre, rol, active) VALUES ($1, $2, $3, $4, true) RETURNING id, email, nombre, rol',
    [email, passwordHash, nombre, rol],
  );
  return rows[0];
};

export const updatePassword = async (id, passwordHash, client = null) => {
  const { rowCount } = await exec(
    client,
    'UPDATE users SET password_hash = $1 WHERE id = $2',
    [passwordHash, id],
  );
  return rowCount;
};

export default { findByEmail, findById, create, updatePassword };
