/**
 * @file /src/models/services/fifo.service.js
 * @description Servicio de consumo PEPS (FIFO) + actualización de lotes.
 * Se ejecuta DENTRO de una transacción abierta por sale.service.
 */

import stockLotRepository from '../repositories/stockLot.repository.js';
import { AppError } from '../errors/AppError.js';

const round4 = (n) => Math.round(n * 10000) / 10000;

/**
 * Consume `qtyNeeded` unidades base de un producto en orden FIFO.
 * Debe llamarse con un `client` de una transacción abierta.
 *
 * Retorna:
 *   {
 *     consumptions: [{ lot_id, qty_taken, unit_cost_real }, ...],
 *     costoPepsTotal: number,  // suma qty_taken × unit_cost_real
 *     movements: [{ lot_id, qty_taken, unit_cost_real }, ...]  // para registrar movements
 *   }
 *
 * Lanza AppError 409 INSUFFICIENT_STOCK si no hay stock suficiente.
 */
export const consumeFifo = async (
  { productId, warehouseId, qtyNeeded },
  client,
) => {
  const result = await stockLotRepository.consumeFromLots(
    { productId, warehouseId, qtyNeeded },
    client,
  );

  if (!result.enough) {
    throw new AppError(
      `Stock insuficiente para producto ${productId}. Disponible: ${result.available}, Requerido: ${qtyNeeded}`,
      {
        status: 409,
        code: 'INSUFFICIENT_STOCK',
        details: {
          product_id: productId,
          available: result.available,
          requested: qtyNeeded,
        },
      },
    );
  }

  // Actualizar qty_remaining en cada lote consumido
  for (const state of result.newLotStates) {
    await client.query(
      'UPDATE stock_lots SET qty_remaining = $1 WHERE id = $2',
      [state.qty_remaining, state.lot_id],
    );
  }

  // Calcular costo PEPS total (suma de qty_taken × unit_cost_real)
  const costoPepsTotal = round4(
    result.consumptions.reduce(
      (sum, c) => sum + c.qty_taken * c.unit_cost_real,
      0,
    ),
  );

  return {
    consumptions: result.consumptions,
    costoPepsTotal,
  };
};

export default { consumeFifo };
