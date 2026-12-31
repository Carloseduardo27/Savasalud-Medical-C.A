/**
 * @file /public/js/models/supplier.model.js
 * @description Modelo de proveedores. Sin DOM, sin window, sin fetch.
 */

import api from '../core/api.js';

/**
 * Lista proveedores.
 * @param {{ includeInactive?: boolean, page?: number, limit?: number }} [query]
 * @returns {Promise<{ items: Array, meta: { page: number, limit: number, total: number } }>}
 */
const list = async (query = {}) => {
  const res = await api.get('/api/catalog/suppliers', { query });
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
  const res = await api.get(`/api/catalog/suppliers/${id}`);
  return res?.supplier ?? null;
};

/**
 * Crea un proveedor. Requeridos: legal_name, rif (regex venezolana).
 * @param {{
 *   legal_name: string,
 *   rif: string,
 *   address?: string,
 *   phone?: string,
 *   email?: string,
 *   contact_name?: string
 * }} payload
 * @returns {Promise<object>}
 */
const create = async (payload) => {
  const res = await api.post('/api/catalog/suppliers', payload);
  return res?.supplier ?? null;
};

/**
 * Actualiza un proveedor. RIF y legal_name siguen siendo obligatorios.
 * @param {number|string} id
 * @param {object} payload
 * @returns {Promise<object>}
 */
const update = async (id, payload) => {
  const res = await api.patch(`/api/catalog/suppliers/${id}`, payload);
  return res?.supplier ?? null;
};

/**
 * Soft delete.
 * @param {number|string} id
 */
const softDelete = async (id) => {
  await api.del(`/api/catalog/suppliers/${id}`);
};

export const supplierModel = {
  list,
  getById,
  create,
  update,
  softDelete,
};

export default supplierModel;
