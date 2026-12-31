/**
 * @file /src/views/json/audit.view.js
 * @description Vista JSON de auditoría. Parsea `diff` JSONB como objeto.
 */

const parseDiff = (diff) => {
  if (diff === null || diff === undefined) return null;
  if (typeof diff === 'object') return diff;
  try {
    return JSON.parse(diff);
  } catch {
    return diff;
  }
};

const formatListItem = (row) => ({
  id: Number(row.id),
  user_id: Number(row.user_id),
  user: row.user_email
    ? {
        id: Number(row.user_id),
        email: row.user_email,
        nombre: row.user_nombre,
      }
    : null,
  action: row.action,
  entity_type: row.entity_type,
  entity_id: Number(row.entity_id),
  ip_address: row.ip_address,
  created_at: row.created_at,
});

const formatDetail = (row) => ({
  id: Number(row.id),
  user_id: Number(row.user_id),
  user: row.user_email
    ? {
        id: Number(row.user_id),
        email: row.user_email,
        nombre: row.user_nombre,
      }
    : null,
  action: row.action,
  entity_type: row.entity_type,
  entity_id: Number(row.entity_id),
  diff: parseDiff(row.diff),
  ip_address: row.ip_address,
  created_at: row.created_at,
});

export const auditView = {
  list: (data, meta) => ({
    data: data.map(formatListItem),
    meta,
  }),
  detail: (row) => ({
    audit: formatDetail(row),
  }),
};

export default auditView;
