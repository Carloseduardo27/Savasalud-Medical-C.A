/**
 * @file /public/js/utils/purchaseCalculator.js
 * @description Réplica EXACTA de src/models/services/purchase.calculator.js
 * (Opción B: flete prorrateado por valor). Puro — sin DOM, sin fetch.
 *
 * Fórmula:
 *   freight_share_i = freight × (subtotal_base_i / total_subtotal)
 *   costo_real_unitario_i = (subtotal_base_i + iva_amount_i + freight_share_i) / qty_base_i
 * Todo redondeado a 4 decimales (consistente con NUMERIC(12,4)).
 *
 * El ÚLTIMO item absorbe el "remainder" para que sum(freight_share) = freight exacto.
 */

const round4 = (n) => Math.round(n * 10000) / 10000;

/**
 * Calcula costos reales y totales de una compra.
 *
 * @param {Array<{ qty_base: number, unit_cost: number, iva_rate?: number }>} items
 * @param {number} [freight=0]
 * @returns {{
 *   items: Array<{
 *     qty_base: number,
 *     unit_cost: number,
 *     iva_rate: number,
 *     subtotal_base: number,
 *     iva_amount: number,
 *     freight_share: number,
 *     costo_real_unitario: number,
 *   }>,
 *   totals: {
 *     subtotal_base: number,
 *     iva_total: number,
 *     freight_cost: number,
 *     total: number,
 *   },
 * }}
 */
export const calculateCosts = (items, freight = 0) => {
  const freightValue = round4(Number(freight) || 0);

  // Primera pasada: subtotal + IVA por item
  const withBase = items.map((it) => {
    const qtyBase = Number(it.qty_base) || 0;
    const unitCost = Number(it.unit_cost) || 0;
    const ivaRate = Number(it.iva_rate) || 0;

    const subtotalBase = round4(qtyBase * unitCost);
    const ivaAmount = round4(subtotalBase * (ivaRate / 100));

    return {
      qty_base: qtyBase,
      unit_cost: unitCost,
      iva_rate: ivaRate,
      subtotal_base: subtotalBase,
      iva_amount: ivaAmount,
    };
  });

  const totalSubtotal = round4(
    withBase.reduce((s, i) => s + i.subtotal_base, 0),
  );
  const totalIva = round4(withBase.reduce((s, i) => s + i.iva_amount, 0));
  const totalQtyBase = withBase.reduce((s, i) => s + i.qty_base, 0);

  // Segunda pasada: prorrateo de flete + costo real unitario
  let allocated = 0;
  const withCost = withBase.map((item, idx) => {
    let freightShare = 0;

    if (freightValue > 0) {
      const isLast = idx === withBase.length - 1;

      if (isLast) {
        // Último item absorbe el remainder para que sum = freight exacto
        freightShare = round4(freightValue - allocated);
      } else if (totalSubtotal > 0) {
        freightShare = round4(
          freightValue * (item.subtotal_base / totalSubtotal),
        );
        allocated += freightShare;
      } else if (totalQtyBase > 0) {
        // Fallback si todos los items tienen costo 0: prorrateo por cantidad
        freightShare = round4(freightValue * (item.qty_base / totalQtyBase));
        allocated += freightShare;
      }
    }

    const costoRealTotal = item.subtotal_base + item.iva_amount + freightShare;
    const costoRealUnitario =
      item.qty_base > 0 ? round4(costoRealTotal / item.qty_base) : 0;

    return {
      ...item,
      freight_share: freightShare,
      costo_real_unitario: costoRealUnitario,
    };
  });

  const total = round4(totalSubtotal + totalIva + freightValue);

  return {
    items: withCost,
    totals: {
      subtotal_base: totalSubtotal,
      iva_total: totalIva,
      freight_cost: freightValue,
      total,
    },
  };
};

/**
 * Convierte qty_presentation + factor en qty_base.
 * Réplica de la lógica del service (qty_base = qty_presentation × factor).
 * @param {number} qtyPresentation
 * @param {number} factor
 * @returns {number}
 */
export const toQtyBase = (qtyPresentation, factor) =>
  round4((Number(qtyPresentation) || 0) * (Number(factor) || 0));

export default { calculateCosts, toQtyBase };
