/**
 * @file /public/js/models/presentation.model.js
 * @description Modelo de presentaciones de producto. Nested bajo producto.
 * Sin DOM, sin window, sin fetch.
 */

import api from '../core/api.js';

/**
 * Lista presentaciones de un producto.
 * @param {number|string} productId
 * @returns {Promise<Array>}
 */
const listByProduct = async (productId) => {
  const res = await api.get(`/api/catalog/products/${productId}/presentations`);
  return Array.isArray(res?.presentations) ? res.presentations : [];
};

/**
 * Crea una presentación. factor > 0 obligatorio, name único por producto.
 * @param {number|string} productId
 * @param {{ name: string, factor: number }} payload
 * @returns {Promise<object>}
 */
const create = async (productId, payload) => {
  const res = await api.post(
    `/api/catalog/products/${productId}/presentations`,
    payload,
  );
  return res?.presentation ?? null;
};

/**
 * Actualiza una presentación. Campos opcionales.
 * @param {number|string} productId
 * @param {number|string} presentationId
 * @param {{ name?: string, factor?: number }} payload
 * @returns {Promise<object>}
 */
const update = async (productId, presentationId, payload) => {
  const res = await api.patch(
    `/api/catalog/products/${productId}/presentations/${presentationId}`,
    payload,
  );
  return res?.presentation ?? null;
};

/**
 * Elimina una presentación.
 * @param {number|string} productId
 * @param {number|string} presentationId
 */
const deleteById = async (productId, presentationId) => {
  await api.del(
    `/api/catalog/products/${productId}/presentations/${presentationId}`,
  );
};

export const presentationModel = {
  listByProduct,
  create,
  update,
  deleteById,
};

export default presentationModel;
