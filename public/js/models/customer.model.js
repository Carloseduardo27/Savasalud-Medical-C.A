/**
 * @file /public/js/models/customer.model.js
 * @description Modelo de clientes. Sin DOM, sin window, sin fetch.
 * Nota: RIF es opcional en customers (null permitido, NO único).
 */

import api from '../core/api.js';

/**
 * Lista clientes.
 * @param {{ includeInactive?: boolean, page?: number, limit?: number }} [query]
 * @returns {Promise<{ items: Array, meta: { page: number, limit: number, total: number } }>}
 */
const list = async (query = {}) => {
  const res = await api.get('/api/catalog/customers', { query });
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
 * @param {number|string} id
 * @returns {Promise<object>}
 */
const getById = async (id) => {
  const res = await api.get(`/api/catalog/customers/${id}`);
  return res?.customer ?? null;
};

/**
 * Crea un cliente. Requerido: name. RIF opcional.
 * @param {{
 *   name: string,
 *   rif?: string|null,
 *   phone?: string,
 *   email?: string,
 *   address?: string
 * }} payload
 * @returns {Promise<object>}
 */
const create = async (payload) => {
  const res = await api.post('/api/catalog/customers', payload);
  return res?.customer ?? null;
};

/**
 * Actualiza un cliente. Se permite `rif: null` para limpiarlo.
 * @param {number|string} id
 * @param {object} payload
 * @returns {Promise<object>}
 */
const update = async (id, payload) => {
  const res = await api.patch(`/api/catalog/customers/${id}`, payload);
  return res?.customer ?? null;
};

/**
 * Soft delete.
 * @param {number|string} id
 */
const softDelete = async (id) => {
  await api.del(`/api/catalog/customers/${id}`);
};

export const customerModel = {
  list,
  getById,
  create,
  update,
  softDelete,
};

export default customerModel;
