/**
 * @file /src/models/repositories/movement.repository.js
 * @description Persistencia de movimientos de inventario (libro mayor inmutable).
 */

import { query as poolQuery } from '../../config/db.js';

const exec = (client, text, params) =>
  client ? client.query(text, params) : poolQuery(text, params);

export const create = async (
  {
    tipo,
    productId,
    warehouseId,
    qtyBase,
    unitCost,
    totalCost,
    referenceType,
    referenceId,
    lotId,
    notes,
    createdBy,
  },
  client = null,
) => {
  const { rows } = await exec(
    client,
    `INSERT INTO movements (
       tipo, product_id, warehouse_id, qty_base,
       unit_cost, total_cost, reference_type, reference_id,
       lot_id, notes, created_by
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     RETURNING *`,
    [
      tipo,
      productId,
      warehouseId,
      qtyBase,
      unitCost,
      totalCost,
      referenceType,
      referenceId,
      lotId,
      notes,
      createdBy,
    ],
  );
  return rows[0];
};

export default { create };
