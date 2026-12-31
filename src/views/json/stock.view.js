/**
 * @file /src/views/json/stock.view.js
 * @description Vista JSON de stock derivado. Calcula stock_status en base a
 * qty_available vs stock_minimo vs punto_reorden.
 */

const computeStockStatus = (qty, stockMinimo, puntoReorden) => {
  const q = Number(qty);
  const sm = Number(stockMinimo);
  const pr = Number(puntoReorden);
  if (q <= 0) return 'zero';
  if (sm > 0 && q < sm) return 'low';
  if (pr > 0 && q < pr) return 'reorder';
  return 'ok';
};

const formatBalance = (row) => ({
  product_id: Number(row.product_id),
  sku: row.sku,
  name: row.name,
  category: row.category,
  base_unit: row.base_unit,
  stock_minimo: Number(row.stock_minimo),
  punto_reorden: Number(row.punto_reorden),
  active: row.active,
  qty_available: Number(row.qty_available),
  stock_status: computeStockStatus(
    row.qty_available,
    row.stock_minimo,
    row.punto_reorden,
  ),
});

const formatMovement = (row) => ({
  id: Number(row.id),
  tipo: row.tipo,
  warehouse_id: Number(row.warehouse_id),
  qty_base: Number(row.qty_base),
  unit_cost: row.unit_cost !== null ? Number(row.unit_cost) : null,
  total_cost: row.total_cost !== null ? Number(row.total_cost) : null,
  reference_type: row.reference_type,
  reference_id: row.reference_id !== null ? Number(row.reference_id) : null,
  lot_id: row.lot_id !== null ? Number(row.lot_id) : null,
  notes: row.notes,
  created_by: Number(row.created_by),
  created_at: row.created_at,
});

const formatReorder = (row) => {
  const qty = Number(row.qty_available);
  const pr = Number(row.punto_reorden);
  return {
    product_id: Number(row.product_id),
    sku: row.sku,
    name: row.name,
    base_unit: row.base_unit,
    stock_minimo: Number(row.stock_minimo),
    punto_reorden: pr,
    qty_available: qty,
    suggested_qty: Math.max(pr - qty, 0),
  };
};

export const stockView = {
  listBalances: (data, meta) => ({
    data: data.map(formatBalance),
    meta,
  }),

  kardex: ({ product, data, meta }) => ({
    product,
    data: data.map(formatMovement),
    meta,
  }),

  listReorder: (data, meta) => ({
    data: data.map(formatReorder),
    meta,
  }),
};

export default stockView;
