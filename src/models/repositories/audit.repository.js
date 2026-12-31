/**
 * @file /src/models/repositories/audit.repository.js
 * @description Escritura y lectura del registro universal de auditoría.
 * Audit log es inmutable (retención §9.3) — no hay UPDATE ni DELETE.
 */

import { query as poolQuery } from '../../config/db.js';

const exec = (client, text, params) =>
  client ? client.query(text, params) : poolQuery(text, params);

export const log = async (
  { userId, action, entityType, entityId, diff = null, ipAddress = null },
  client = null,
) => {
  await exec(
    client,
    `INSERT INTO audit_log (user_id, action, entity_type, entity_id, diff, ip_address)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      userId,
      action,
      entityType,
      entityId,
      diff === null ? null : JSON.stringify(diff),
      ipAddress,
    ],
  );
};

/**
 * Lista audit_log con filtros y paginación. Cada row incluye user enriquecido.
 */
export const list = async ({
  entity_type,
  entity_id,
  user_id,
  action,
  fecha_desde,
  fecha_hasta,
  page = 1,
  limit = 20,
}) => {
  const conditions = [];
  const params = [];
  let i = 1;

  if (entity_type) {
    conditions.push(`a.entity_type = $${i++}`);
    params.push(entity_type);
  }
  if (entity_id !== undefined && entity_id !== null && entity_id !== '') {
    conditions.push(`a.entity_id = $${i++}`);
    params.push(Number(entity_id));
  }
  if (user_id !== undefined && user_id !== null && user_id !== '') {
    conditions.push(`a.user_id = $${i++}`);
    params.push(Number(user_id));
  }
  if (action) {
    conditions.push(`a.action = $${i++}`);
    params.push(action);
  }
  if (fecha_desde) {
    conditions.push(`a.created_at >= $${i++}::date`);
    params.push(fecha_desde);
  }
  if (fecha_hasta) {
    conditions.push(`a.created_at < ($${i++}::date + INTERVAL '1 day')`);
    params.push(fecha_hasta);
  }

  const where =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const countResult = await poolQuery(
    `SELECT COUNT(1)::int AS total FROM audit_log a ${where}`,
    params,
  );
  const total = countResult.rows[0].total;

  const offset = (page - 1) * limit;
  const dataParams = [...params, limit, offset];

  const dataResult = await poolQuery(
    `SELECT
       a.id,
       a.user_id,
       a.action,
       a.entity_type,
       a.entity_id,
       a.diff,
       a.ip_address,
       a.created_at,
       u.email AS user_email,
       u.nombre AS user_nombre
     FROM audit_log a
     LEFT JOIN users u ON u.id = a.user_id
     ${where}
     ORDER BY a.created_at DESC, a.id DESC
     LIMIT $${i} OFFSET $${i + 1}`,
    dataParams,
  );

  return { data: dataResult.rows, meta: { page, limit, total } };
};

/**
 * Encuentra un registro de audit_log por id, con user enriquecido.
 */
export const findByIdEnriched = async (id, client = null) => {
  const { rows } = await exec(
    client,
    `SELECT
       a.id,
       a.user_id,
       a.action,
       a.entity_type,
       a.entity_id,
       a.diff,
       a.ip_address,
       a.created_at,
       u.email AS user_email,
       u.nombre AS user_nombre
     FROM audit_log a
     LEFT JOIN users u ON u.id = a.user_id
     WHERE a.id = $1
     LIMIT 1`,
    [id],
  );
  return rows[0] || null;
};

export default { log, list, findByIdEnriched };
