/**
 * @file /src/models/repositories/session.repository.js
 * @description Persistencia de sesiones activas.
 */

import { query as poolQuery } from '../../config/db.js';

const exec = (client, text, params) =>
  client ? client.query(text, params) : poolQuery(text, params);

export const create = async (
  { sessionId, userId, expiresAt },
  client = null,
) => {
  await exec(
    client,
    'INSERT INTO sessions (id, user_id, expires_at) VALUES ($1, $2, $3)',
    [sessionId, userId, expiresAt],
  );
};

export const findValidById = async (sessionId, client = null) => {
  const { rows } = await exec(
    client,
    `SELECT u.id, u.email, u.nombre, u.rol, s.id AS session_id, s.expires_at
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.id = $1 AND s.expires_at > NOW() AND u.active = true
     LIMIT 1`,
    [sessionId],
  );
  return rows[0] || null;
};

export const deleteById = async (sessionId, client = null) => {
  const { rowCount } = await exec(
    client,
    'DELETE FROM sessions WHERE id = $1',
    [sessionId],
  );
  return rowCount;
};

export const deleteAllByUserId = async (userId, client = null) => {
  const { rowCount } = await exec(
    client,
    'DELETE FROM sessions WHERE user_id = $1',
    [userId],
  );
  return rowCount;
};

export const deleteAllByUserIdExcept = async (
  userId,
  exceptSessionId,
  client = null,
) => {
  const { rowCount } = await exec(
    client,
    'DELETE FROM sessions WHERE user_id = $1 AND id <> $2',
    [userId, exceptSessionId],
  );
  return rowCount;
};

export default {
  create,
  findValidById,
  deleteById,
  deleteAllByUserId,
  deleteAllByUserIdExcept,
};
