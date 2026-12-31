/**
 * @file /src/views/json/sale.view.js
 * @description Vista JSON de ventas.
 */

const formatSale = (s) => ({
  id: s.id,
  customer_id: s.customer_id,
  warehouse_id: s.warehouse_id,
  subtotal: s.subtotal,
  discount: s.discount,
  total: s.total,
  costo_peps_total: s.costo_peps_total,
  margen: s.margen,
  currency_code: s.currency_code,
  notes: s.notes,
  created_by: s.created_by,
  created_at: s.created_at,
});

const formatItem = (it) => ({
  id: it.id,
  product_id: it.product_id,
  presentation_name: it.presentation_name,
  factor: it.factor,
  qty_presentation: it.qty_presentation,
  qty_base: it.qty_base,
  unit_price: it.unit_price,
  subtotal: it.subtotal,
  costo_peps: it.costo_peps,
});

export const saleView = {
  created: ({ sale, items }) => ({
    sale: formatSale(sale),
    items: items.map(formatItem),
  }),

  detail: ({ sale, items }) => ({
    sale: formatSale(sale),
    items: items.map(formatItem),
  }),

  list: (data, meta) => ({
    data: data.map(formatSale),
    meta,
  }),
};

export default saleView;
