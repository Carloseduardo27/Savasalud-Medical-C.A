/**
 * @file /public/js/models/audit.model.js
 * @description Modelo de auditoría. Solo lectura — audit_log es inmutable
 * (no permite DELETE por diseño §9.3).
 *
 * HTTP wrappers vía api.js. Sin DOM, sin window, sin fetch.
 *
 * Las rows incluyen `user` enriquecido (id, email, nombre) y `diff` como
 * objeto JSON parseado (no string).
 */

import api from '../core/api.js';

/**
 * Lista registros de auditoría con filtros y paginación.
 *
 * @param {{
 *   entity_type?: string,
 *   entity_id?: number|string,
 *   user_id?: number|string,
 *   action?: string,
 *   fecha_desde?: string,
 *   fecha_hasta?: string,
 *   page?: number,
 *   limit?: number
 * }} [query]
 * @returns {Promise<{ items: Array, meta: { page: number, limit: number, total: number } }>}
 */
const list = async (query = {}) => {
  const res = await api.get('/api/audit', { query });
  const data = Array.isArray(res?.data) ? res.data : [];
  const meta = res?.meta ?? {};
  return {
    items: data,
    meta: {
      page: Number(meta.page) || 1,
      limit: Number(meta.limit) || data.length || 20,
      total:
        Number(meta.total) ||
        Number(meta.count) ||
        Number(meta.totalCount) ||
        data.length,
    },
  };
};

/**
 * Obtiene un registro de auditoría por ID.
 * `diff` viene como objeto JSON (parseado del JSONB) o null.
 *
 * @param {number|string} id
 * @returns {Promise<object>}
 */
const getById = async (id) => {
  const res = await api.get(`/api/audit/${id}`);
  // El backend devuelve la row directa (no envuelta en { audit: ... })
  // Si viene envuelta, desenvuelve defensivamente
  if (res && typeof res === 'object' && 'id' in res) return res;
  if (res?.audit) return res.audit;
  return res ?? null;
};

export const auditModel = {
  list,
  getById,
};

export default auditModel;
