/**
 * @file /public/js/models/product.model.js
 * @description Modelo de productos. Estado local mínimo, llamadas HTTP vía api.
 * Sin DOM, sin window, sin fetch.
 */

import api from '../core/api.js';

/**
 * Lista productos con filtros y paginación.
 * @param {{ includeInactive?: boolean, search?: string, category?: string, page?: number, limit?: number }} [query]
 * @returns {Promise<{ items: Array, meta: { page: number, limit: number, total: number } }>}
 */
const list = async (query = {}) => {
  const res = await api.get('/api/catalog/products', { query });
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
 * Obtiene un producto por ID.
 * @param {number|string} id
 * @returns {Promise<object>}
 */
const getById = async (id) => {
  const res = await api.get(`/api/catalog/products/${id}`);
  return res?.product ?? null;
};

/**
 * Crea un producto. Requeridos: sku, name, base_unit.
 * @param {{
 *   sku: string,
 *   name: string,
 *   base_unit: string,
 *   barcode?: string,
 *   description?: string,
 *   category?: string,
 *   stock_minimo?: number,
 *   punto_reorden?: number
 * }} payload
 * @returns {Promise<object>}
 */
const create = async (payload) => {
  const res = await api.post('/api/catalog/products', payload);
  return res?.product ?? null;
};

/**
 * Actualiza un producto. Requiere `version` actual.
 * @param {number|string} id
 * @param {{
 *   version: number,
 *   sku?: string,
 *   name?: string,
 *   base_unit?: string,
 *   barcode?: string|null,
 *   description?: string,
 *   category?: string,
 *   stock_minimo?: number,
 *   punto_reorden?: number
 * }} payload
 * @returns {Promise<object>}
 */
const update = async (id, payload) => {
  const res = await api.patch(`/api/catalog/products/${id}`, payload);
  return res?.product ?? null;
};

/**
 * Soft delete (marca active=false). No borra datos.
 * @param {number|string} id
 */
const softDelete = async (id) => {
  await api.del(`/api/catalog/products/${id}`);
};

/**
 * Adquiere lock de edición. Devuelve { granted: true, locked_at } o lanza 423 PRODUCT_LOCKED.
 * @param {number|string} id
 * @returns {Promise<{ granted: boolean, locked_at: string }>}
 */
const acquireLock = async (id) => {
  const res = await api.post(`/api/catalog/products/${id}/lock`);
  return res ?? { granted: false };
};

/**
 * Libera lock de edición. Falla con 403 NOT_LOCK_HOLDER si no eres el holder.
 * @param {number|string} id
 */
const releaseLock = async (id) => {
  await api.del(`/api/catalog/products/${id}/lock`);
};

export const productModel = {
  list,
  getById,
  create,
  update,
  softDelete,
  acquireLock,
  releaseLock,
};

export default productModel;
