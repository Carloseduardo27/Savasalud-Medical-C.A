/**
 * @file /public/js/models/stock.model.js
 * @description Modelo de stock derivado (solo lectura — regla §4.1).
 * Se usa para la búsqueda por SKU/barcode en el form de ventas y para
 * futuras vistas de stock/kardex/reorden en Fase 5.6.
 *
 * Sin DOM, sin window, sin fetch.
 */

import api from '../core/api.js';

/**
 * Lista stock con filtros y paginación.
 *
 * @param {{
 *   category?: string,
 *   warehouse_id?: number,
 *   search?: string,
 *   includeZero?: boolean,
 *   includeInactive?: boolean,
 *   page?: number,
 *   limit?: number
 * }} [query]
 * @returns {Promise<{ items: Array, meta: { page, limit, total } }>}
 */
const list = async (query = {}) => {
  const res = await api.get('/api/stock', { query });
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
 * Busca productos con stock disponible por SKU/nombre/categoría.
 * Excluye productos con stock=0 y productos inactivos (para el form de venta).
 *
 * @param {string} term
 * @param {{ limit?: number }} [opts]
 * @returns {Promise<Array<object>>}
 */
const search = async (term, opts = {}) => {
  const { items } = await list({
    search: term,
    limit: opts.limit || 20,
    includeZero: false,
    includeInactive: false,
  });
  return items;
};

/**
 * Kardex de un producto (movimientos paginados).
 *
 * @param {number|string} productId
 * @param {{
 *   fecha_desde?: string,
 *   fecha_hasta?: string,
 *   tipo?: string,
 *   page?: number,
 *   limit?: number
 * }} [query]
 * @returns {Promise<{ product: object, movements: Array, meta: object }>}
 */
const kardex = async (productId, query = {}) => {
  return api.get(`/api/stock/${productId}/kardex`, { query });
};

/**
 * Lista productos bajo punto de reorden (con `suggested_qty`).
 *
 * @param {{
 *   warehouse_id?: number,
 *   category?: string,
 *   page?: number,
 *   limit?: number
 * }} [query]
 * @returns {Promise<{ items: Array, meta: { page, limit, total } }>}
 */
const reorder = async (query = {}) => {
  const res = await api.get('/api/stock/reorder', { query });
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

export const stockModel = {
  list,
  search,
  kardex,
  reorder,
};

export default stockModel;
