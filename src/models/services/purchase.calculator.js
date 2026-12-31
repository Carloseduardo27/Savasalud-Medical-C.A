/**
 * @file /src/models/services/purchase.calculator.js
 * @description Cálculos puros de costos de compra (PEPS + flete prorrateado por valor).
 * Fórmula (Opción B):
 *   freight_share_i = freight × (subtotal_base_i / total_subtotal)
 *   costo_real_unitario_i = (subtotal_base_i + iva_amount_i + freight_share_i) / qty_base_i
 * Todo redondeado a 4 decimales (consistente con NUMERIC(12,4)).
 */

const round4 = (n) => Math.round(n * 10000) / 10000;

/**
 * Calcula costos reales y totales de una compra.
 *
 * @param {Array<{ qty_base: number, unit_cost: number, iva_rate: number }>} items - Items con qty_base ya resuelto
 * @param {number} freight - Costo total de flete (default 0)
 * @returns {{
 *   items: Array<{ qty_base: number, unit_cost: number, iva_rate: number, subtotal_base: number, iva_amount: number, freight_share: number, costo_real_unitario: number }>,
 *   totals: { subtotal_base: number, iva_total: number, freight_cost: number, total: number }
 * }}
 */
export const calculateCosts = (items, freight = 0) => {
  const freightValue = round4(Number(freight) || 0);

  // Primera pasada: subtotal + IVA por item
  const withBase = items.map((it) => {
    const qtyBase = Number(it.qty_base);
    const unitCost = Number(it.unit_cost);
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
        // Último item absorbe el "remainder" para que la suma sea exactamente freightValue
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

export default { calculateCosts };
