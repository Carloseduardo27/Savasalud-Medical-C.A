/**
 * @file /src/views/json/purchase.view.js
 * @description Vista JSON de compras. El detalle expone 2 bloques diferenciados
 * (§6.3): fiscal (5 campos inmutables + quién/cuándo) + metadata (clave-valor).
 */

const formatSummary = (p) => ({
  id: p.id,
  warehouse_id: p.warehouse_id,
  freight_cost: p.freight_cost,
  subtotal_base: p.subtotal_base,
  iva_total: p.iva_total,
  total: p.total,
  currency_code: p.currency_code,
  exchange_rate: p.exchange_rate,
  status: p.status,
  created_at: p.created_at,
});

const formatFiscal = (p) => ({
  supplier_legal_name: p.supplier_legal_name,
  supplier_rif: p.supplier_rif,
  invoice_number: p.invoice_number,
  control_number: p.control_number,
  issue_date: p.issue_date,
  supplier_id: p.supplier_id,
  registered_by: p.created_by,
  registered_at: p.created_at,
});

const formatMetadata = (metadata) =>
  metadata.map((m) => ({
    key: m.meta_key,
    value: m.meta_value,
    created_by: m.created_by,
    created_at: m.created_at,
  }));

export const purchaseView = {
  created: ({ purchase, items, metadata, lots }) => ({
    purchase: formatSummary(purchase),
    fiscal: formatFiscal(purchase),
    items,
    metadata: formatMetadata(metadata),
    lots,
  }),

  detail: ({ purchase, items, metadata }) => ({
    purchase: formatSummary(purchase),
    fiscal: formatFiscal(purchase),
    items,
    metadata: formatMetadata(metadata),
  }),

  list: (data, meta) => ({ data, meta }),
};

export default purchaseView;
