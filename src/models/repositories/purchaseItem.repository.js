/**
 * @file /src/models/repositories/purchaseItem.repository.js
 * @description Persistencia de ítems de compra.
 */

import { query as poolQuery } from '../../config/db.js';

const exec = (client, text, params) =>
  client ? client.query(text, params) : poolQuery(text, params);

export const create = async (
  {
    purchase_id,
    product_id,
    presentation_name,
    factor,
    qty_presentation,
    qty_base,
    unit_cost,
    iva_rate,
    subtotal_base,
    iva_amount,
    costo_real_unitario,
  },
  client = null,
) => {
  const { rows } = await exec(
    client,
    `INSERT INTO purchase_items (
       purchase_id, product_id, presentation_name, factor,
       qty_presentation, qty_base, unit_cost, iva_rate,
       subtotal_base, iva_amount, costo_real_unitario
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     RETURNING *`,
    [
      purchase_id,
      product_id,
      presentation_name,
      factor,
      qty_presentation,
      qty_base,
      unit_cost,
      iva_rate,
      subtotal_base,
      iva_amount,
      costo_real_unitario,
    ],
  );
  return rows[0];
};

export const findByPurchaseId = async (purchaseId, client = null) => {
  const { rows } = await exec(
    client,
    'SELECT * FROM purchase_items WHERE purchase_id = $1 ORDER BY id ASC',
    [purchaseId],
  );
  return rows;
};

export default { create, findByPurchaseId };
