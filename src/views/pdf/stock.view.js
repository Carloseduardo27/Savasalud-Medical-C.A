/**
 * @file /src/views/pdf/stock.view.js
 * @description PDF del reporte de stock: summary + por categoría + productos.
 */

import {
  MARGIN,
  COLORS,
  formatNumber,
  formatCurrency,
  dateStamp,
  setPdfHeaders,
  createPdfDoc,
  drawHeader,
  drawBlockHeader,
  drawSummaryGrid,
  drawTable,
  finalizePdf,
} from './pdf.utils.js';

export const streamStockPdf = (res, data) => {
  setPdfHeaders(res, `reporte-stock-${dateStamp()}.pdf`);

  const doc = createPdfDoc({
    Title: 'Reporte de Stock',
    Subject: 'Stock actual con valor contable',
  });
  doc.pipe(res);

  const summary = data.summary || {};
  const items = data.items || [];
  const byCategory = summary.by_category || [];

  drawHeader(doc, {
    title: 'REPORTE DE STOCK',
    subtitle: `${items.length} productos · Valor contable total: ${formatCurrency(summary.total_value || 0)}`,
  });

  drawSummaryGrid(doc, [
    { label: 'Productos', value: String(summary.total_products || 0) },
    { label: 'Unidades', value: formatNumber(summary.total_units || 0, 2) },
    { label: 'Valor total', value: formatCurrency(summary.total_value || 0) },
    {
      label: 'Bajo mínimo',
      value: String(summary.low_stock_count || 0),
      color:
        (summary.low_stock_count || 0) > 0 ? COLORS.danger : COLORS.primary,
    },
    {
      label: 'Sin stock',
      value: String(summary.out_of_stock_count || 0),
      color:
        (summary.out_of_stock_count || 0) > 0 ? COLORS.danger : COLORS.primary,
    },
  ]);

  drawBlockHeader(doc, `STOCK POR CATEGORÍA (${byCategory.length})`);
  drawTable(doc, {
    columns: [
      { key: 'category', label: 'Categoría', width: 180 },
      { key: 'products', label: 'Productos', width: 70, align: 'right' },
      {
        key: 'units',
        label: 'Unidades',
        width: 90,
        align: 'right',
        format: (r) => formatNumber(r.units, 2),
      },
      {
        key: 'value',
        label: 'Valor',
        width: 100,
        align: 'right',
        format: (r) => formatCurrency(r.value),
      },
    ],
    rows: byCategory,
    emptyMessage: '(Sin categorías)',
  });

  drawBlockHeader(doc, `PRODUCTOS (${items.length})`);
    drawTable(doc, {
      columns: [
        { key: 'sku', label: 'SKU', width: 45 },
        { key: 'name', label: 'Producto', width: 95 },
        { key: 'category', label: 'Cat.', width: 45 },
        {
          key: 'qty_available',
          label: 'Stock',
          width: 45,
          align: 'right',
          format: (r) => formatNumber(r.qty_available, 2),
        },
        {
          key: 'stock_minimo',
          label: 'Mín',
          width: 35,
          align: 'right',
          format: (r) => formatNumber(r.stock_minimo, 2),
        },
        {
          key: 'punto_reorden',
          label: 'Reord',
          width: 35,
          align: 'right',
          format: (r) => formatNumber(r.punto_reorden, 2),
        },
        {
          key: 'stock_status',
          label: 'Estado',
          width: 40,
          format: (r) => r.stock_status,
        },
        {
          key: 'avg_cost',
          label: 'Costo prom',
          width: 45,
          align: 'right',
          format: (r) => formatCurrency(r.avg_cost),
        },
        {
          key: 'total_value',
          label: 'Valor',
          width: 45,
          align: 'right',
          format: (r) => formatCurrency(r.total_value),
        },
      ],
      rows: items,
      emptyMessage: '(Sin productos)',
    });

  finalizePdf(doc, res, 'Reporte de Stock');
};

export default { streamStockPdf };
