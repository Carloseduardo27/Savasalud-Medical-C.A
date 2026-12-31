/**
 * @file /src/models/entities/SaleItem.entity.js
 * @description Transforma filas de sale_items en objetos públicos.
 */

export const toPublicSaleItem = (row) => {
  if (!row) return null;
  return {
    id: Number(row.id),
    sale_id: Number(row.sale_id),
    product_id: Number(row.product_id),
    presentation_name: row.presentation_name,
    factor: row.factor !== null ? Number(row.factor) : null,
    qty_presentation: Number(row.qty_presentation),
    qty_base: Number(row.qty_base),
    unit_price: Number(row.unit_price),
    subtotal: Number(row.subtotal),
    costo_peps: Number(row.costo_peps),
  };
};

export default { toPublicSaleItem };
