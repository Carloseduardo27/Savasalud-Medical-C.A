/**
 * @file /src/models/repositories/passwordReset.repository.js
 * @description Persistencia de tokens de recuperación de contraseña.
 */

import { query as poolQuery } from '../../config/db.js';

const exec = (client, text, params) =>
  client ? client.query(text, params) : poolQuery(text, params);

export const create = async ({ userId, token, expiresAt }, client = null) => {
  const { rows } = await exec(
    client,
    'INSERT INTO password_reset_tokens (user_id, token, expires_at) VALUES ($1, $2, $3) RETURNING id',
    [userId, token, expiresAt],
  );
  return rows[0];
};

export const findValidByToken = async (token, client = null) => {
  const { rows } = await exec(
    client,
    `SELECT id, user_id, token, expires_at, used_at
     FROM password_reset_tokens
     WHERE token = $1 AND used_at IS NULL AND expires_at > NOW()
     LIMIT 1`,
    [token],
  );
  return rows[0] || null;
};

export const markUsed = async (token, client = null) => {
  const { rowCount } = await exec(
    client,
    'UPDATE password_reset_tokens SET used_at = NOW() WHERE token = $1 AND used_at IS NULL',
    [token],
  );
  return rowCount;
};

export const markAllUsedByUserId = async (userId, client = null) => {
  const { rowCount } = await exec(
    client,
    'UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL',
    [userId],
  );
  return rowCount;
};

export default { create, findValidByToken, markUsed, markAllUsedByUserId };
