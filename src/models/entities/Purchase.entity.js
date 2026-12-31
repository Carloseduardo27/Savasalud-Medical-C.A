/**
 * @file /src/models/entities/Purchase.entity.js
 * @description Transforma filas de purchases en objetos públicos de dominio.
 */

export const toPublicPurchase = (row) => {
  if (!row) return null;
  return {
    id: Number(row.id),
    supplier_id: row.supplier_id !== null ? Number(row.supplier_id) : null,
    supplier_legal_name: row.supplier_legal_name,
    supplier_rif: row.supplier_rif,
    invoice_number: row.invoice_number,
    control_number: row.control_number,
    issue_date: row.issue_date,
    warehouse_id: Number(row.warehouse_id),
    freight_cost: Number(row.freight_cost),
    subtotal_base: Number(row.subtotal_base),
    iva_total: Number(row.iva_total),
    total: Number(row.total),
    currency_code: row.currency_code,
    exchange_rate:
      row.exchange_rate !== null ? Number(row.exchange_rate) : null,
    status: row.status,
    created_by: Number(row.created_by),
    created_at: row.created_at,
  };
};

export default { toPublicPurchase };
