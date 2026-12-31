/**
 * @file /public/js/models/sale.model.js
 * @description Modelo de ventas. HTTP wrappers vía api.js.
 * Sin DOM, sin window, sin fetch.
 *
 * Ventas son INMUTABLES — solo create, list, getById.
 * No hay update ni delete por diseño (PEPS + audit trail).
 */

import api from '../core/api.js';

/**
 * Crea una venta con costeo PEPS (FIFO) en el backend.
 *
 * @param {{
 *   items: Array<{
 *     product_id: number,
 *     presentation: string,
 *     qty_presentation: number,
 *     unit_price: number
 *   }>,
 *   customer_id?: number,
 *   warehouse_id?: number,
 *   discount?: number,
 *   currency_code?: string,
 *   notes?: string
 * }} payload
 * @returns {Promise<{ sale: object, items: Array<object> }>}
 */
const create = async (payload) => {
  return api.post('/api/sales', payload);
};

/**
 * Lista ventas con filtros y paginación.
 *
 * @param {{
 *   customer_id?: number,
 *   fecha_desde?: string,
 *   fecha_hasta?: string,
 *   page?: number,
 *   limit?: number
 * }} [query]
 * @returns {Promise<{ items: Array, meta: { page, limit, total } }>}
 */
const list = async (query = {}) => {
  const res = await api.get('/api/sales', { query });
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
 * Detalle de venta: sale + items (con costo_peps por item).
 *
 * @param {number|string} id
 * @returns {Promise<{ sale: object, items: Array<object> }>}
 */
const getById = async (id) => {
  return api.get(`/api/sales/${id}`);
};

export const saleModel = {
  create,
  list,
  getById,
};

export default saleModel;
