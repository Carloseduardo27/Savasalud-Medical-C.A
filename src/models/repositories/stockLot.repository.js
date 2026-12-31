/**
 * @file /src/models/repositories/stockLot.repository.js
 * @description Persistencia de lotes PEPS (stock_lots) + consumo FIFO con SKIP LOCKED.
 */

import { query as poolQuery } from '../../config/db.js';

const exec = (client, text, params) =>
  client ? client.query(text, params) : poolQuery(text, params);

export const createFifoLot = async (
  {
    productId,
    warehouseId,
    lotCode,
    qtyInitial,
    qtyRemaining,
    unitCostReal,
    expirationDate,
    purchaseItemId,
  },
  client = null,
) => {
  const { rows } = await exec(
    client,
    `INSERT INTO stock_lots (
       product_id, warehouse_id, lot_code,
       qty_initial, qty_remaining, unit_cost_real,
       expiration_date, purchase_item_id
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     RETURNING *`,
    [
      productId,
      warehouseId,
      lotCode,
      qtyInitial,
      qtyRemaining,
      unitCostReal,
      expirationDate,
      purchaseItemId,
    ],
  );
  return rows[0];
};

export const findByPurchaseItemId = async (purchaseItemId, client = null) => {
  const { rows } = await exec(
    client,
    'SELECT * FROM stock_lots WHERE purchase_item_id = $1 LIMIT 1',
    [purchaseItemId],
  );
  return rows[0] || null;
};

/**
 * Consume qty_needed del producto en orden FIFO (más viejo primero).
 * Usa FOR UPDATE SKIP LOCKED para evitar deadlocks en concurrencia.
 *
 * Retorna:
 *  - { enough: true, consumptions: [{ lot_id, qty_taken, unit_cost_real }], newLotStates: [{ lot_id, qty_remaining }] }
 *  - { enough: false, available: number }  (si no hay stock suficiente)
 *
 * Debe llamarse DENTRO de una transacción (client no null).
 */
export const consumeFromLots = async (
  { productId, warehouseId, qtyNeeded },
  client,
) => {
  const { rows: lots } = await client.query(
    `SELECT id, qty_remaining, unit_cost_real
     FROM stock_lots
     WHERE product_id = $1
       AND warehouse_id = $2
       AND qty_remaining > 0
     ORDER BY received_at ASC, id ASC
     FOR UPDATE SKIP LOCKED`,
    [productId, warehouseId],
  );

  const totalAvailable = lots.reduce(
    (sum, l) => sum + Number(l.qty_remaining),
    0,
  );

  if (totalAvailable < qtyNeeded) {
    return { enough: false, available: totalAvailable };
  }

  const consumptions = [];
  const newLotStates = [];
  let remaining = qtyNeeded;

  for (const lot of lots) {
    if (remaining <= 0) break;
    const lotQty = Number(lot.qty_remaining);
    const take = Math.min(lotQty, remaining);
    const newQty = Math.round((lotQty - take) * 10000) / 10000;

    consumptions.push({
      lot_id: Number(lot.id),
      qty_taken: take,
      unit_cost_real: Number(lot.unit_cost_real),
    });
    newLotStates.push({
      lot_id: Number(lot.id),
      qty_remaining: newQty,
    });

    remaining = Math.round((remaining - take) * 10000) / 10000;
  }

  return { enough: true, consumptions, newLotStates };
};

export default {
  createFifoLot,
  findByPurchaseItemId,
  consumeFromLots,
};
