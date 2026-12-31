/**
 * @file /src/models/entities/PurchaseItem.entity.js
 * @description Transforma filas de purchase_items en objetos públicos.
 */

export const toPublicPurchaseItem = (row) => {
  if (!row) return null;
  return {
    id: Number(row.id),
    purchase_id: Number(row.purchase_id),
    product_id: Number(row.product_id),
    presentation_name: row.presentation_name,
    factor: Number(row.factor),
    qty_presentation: Number(row.qty_presentation),
    qty_base: Number(row.qty_base),
    unit_cost: Number(row.unit_cost),
    iva_rate: Number(row.iva_rate),
    subtotal_base: Number(row.subtotal_base),
    iva_amount: Number(row.iva_amount),
    costo_real_unitario: Number(row.costo_real_unitario),
  };
};

export default { toPublicPurchaseItem };
