/**
 * @file /src/models/entities/Sale.entity.js
 * @description Transforma filas de sales en objetos públicos de dominio.
 */

export const toPublicSale = (row) => {
  if (!row) return null;
  return {
    id: Number(row.id),
    customer_id: row.customer_id !== null ? Number(row.customer_id) : null,
    warehouse_id: Number(row.warehouse_id),
    subtotal: Number(row.subtotal),
    discount: Number(row.discount),
    total: Number(row.total),
    costo_peps_total: Number(row.costo_peps_total),
    margen: Number(row.margen),
    currency_code: row.currency_code,
    notes: row.notes,
    created_by: Number(row.created_by),
    created_at: row.created_at,
  };
};

export default { toPublicSale };
