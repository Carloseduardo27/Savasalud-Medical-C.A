/**
 * @file /src/models/repositories/saleItem.repository.js
 * @description Persistencia de ítems de venta.
 */

import { query as poolQuery } from '../../config/db.js';

const exec = (client, text, params) =>
  client ? client.query(text, params) : poolQuery(text, params);

export const create = async (
  {
    sale_id,
    product_id,
    presentation_name,
    factor,
    qty_presentation,
    qty_base,
    unit_price,
    subtotal,
    costo_peps,
  },
  client = null,
) => {
  const { rows } = await exec(
    client,
    `INSERT INTO sale_items (
       sale_id, product_id, presentation_name, factor,
       qty_presentation, qty_base, unit_price, subtotal, costo_peps
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     RETURNING *`,
    [
      sale_id,
      product_id,
      presentation_name,
      factor,
      qty_presentation,
      qty_base,
      unit_price,
      subtotal,
      costo_peps,
    ],
  );
  return rows[0];
};

export const findBySaleId = async (saleId, client = null) => {
  const { rows } = await exec(
    client,
    'SELECT * FROM sale_items WHERE sale_id = $1 ORDER BY id ASC',
    [saleId],
  );
  return rows;
};

export default { create, findBySaleId };
