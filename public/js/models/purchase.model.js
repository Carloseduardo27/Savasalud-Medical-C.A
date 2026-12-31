/**
 * @file /public/js/models/purchase.model.js
 * @description Modelo de compras. HTTP wrappers vía api.js.
 * Sin DOM, sin window, sin fetch.
 *
 * Compras son INMUTABLES — solo create, list, getById, pdfUrl.
 * No hay update ni delete por diseño (blindaje fiscal §6.3).
 */

import api from '../core/api.js';

/**
 * Crea una compra con blindaje fiscal.
 *
 * @param {{
 *   supplier_legal_name: string,
 *   supplier_rif: string,
 *   invoice_number: string,
 *   control_number: string,
 *   issue_date: string,
 *   items: Array<{
 *     product_id: number,
 *     presentation: string,
 *     qty_presentation: number,
 *     unit_cost: number,
 *     iva_rate?: number
 *   }>,
 *   metadata?: Array<{ key: string, value: string }>,
 *   supplier_id?: number,
 *   warehouse_id?: number,
 *   freight_cost?: number,
 *   currency_code?: string,
 *   exchange_rate?: number
 * }} payload
 * @returns {Promise<{ purchase, fiscal, items, metadata, lots }>}
 */
const create = async (payload) => {
  return api.post('/api/purchases', payload);
};

/**
 * Lista compras con filtros y paginación.
 *
 * @param {{
 *   supplier_id?: number,
 *   supplier_rif?: string,
 *   invoice_number?: string,
 *   fecha_desde?: string,
 *   fecha_hasta?: string,
 *   page?: number,
 *   limit?: number
 * }} [query]
 * @returns {Promise<{ items: Array, meta: { page, limit, total } }>}
 */
const list = async (query = {}) => {
  const res = await api.get('/api/purchases', { query });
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
 * Detalle de compra: 2 bloques (fiscal + metadata) + items.
 *
 * @param {number|string} id
 * @returns {Promise<{ purchase, fiscal, items, metadata }>}
 */
const getById = async (id) => {
  return api.get(`/api/purchases/${id}`);
};

/**
 * URL del PDF de la compra. La vista la usa para abrir en nueva pestaña.
 * @param {number|string} id
 * @returns {string}
 */
const pdfUrl = (id) => `/api/purchases/${id}/pdf`;

export const purchaseModel = {
  create,
  list,
  getById,
  pdfUrl,
};

export default purchaseModel;
