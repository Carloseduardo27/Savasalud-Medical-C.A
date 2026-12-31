/**
 * @file /src/views/pdf/sales.view.js
 * @description PDF del reporte de ventas: summary + por día + por producto + items.
 */

import {
  MARGIN,
  COLORS,
  formatNumber,
  formatCurrency,
  formatDate,
  formatDateOnly,
  dateStamp,
  setPdfHeaders,
  createPdfDoc,
  drawHeader,
  drawBlockHeader,
  drawSummaryGrid,
  drawTable,
  finalizePdf,
} from './pdf.utils.js';

export const streamSalesPdf = (res, data) => {
  setPdfHeaders(res, `reporte-ventas-${dateStamp()}.pdf`);

  const doc = createPdfDoc({
    Title: 'Reporte de Ventas',
    Subject: 'Ventas con costo PEPS y márgenes',
  });
  doc.pipe(res);

  const summary = data.summary || {};
  const items = data.items || [];
  const byDay = summary.by_day || [];
  const byProduct = summary.by_product || [];
  const filters = data.filters || {};

  const subtitleParts = [];
  if (filters.fecha_desde) subtitleParts.push(`Desde ${filters.fecha_desde}`);
  if (filters.fecha_hasta) subtitleParts.push(`Hasta ${filters.fecha_hasta}`);
  if (filters.customer_id)
    subtitleParts.push(`Cliente #${filters.customer_id}`);
  const subtitle =
    subtitleParts.length > 0 ? subtitleParts.join(' · ') : 'Todas las ventas';

  drawHeader(doc, {
    title: 'REPORTE DE VENTAS',
    subtitle,
  });

  const margenPct = Number(summary.margen_pct) || 0;
  const totalMargen = Number(summary.total_margen) || 0;

  drawSummaryGrid(doc, [
    { label: 'Ventas', value: String(summary.total_sales || 0) },
    {
      label: 'Total',
      value: formatCurrency(summary.total_amount || 0),
      color: COLORS.primary,
    },
    {
      label: 'Costo PEPS',
      value: formatCurrency(summary.total_costo_peps || 0),
    },
    {
      label: 'Margen',
      value: formatCurrency(totalMargen),
      color: totalMargen < 0 ? COLORS.danger : COLORS.success,
    },
    {
      label: 'Margen %',
      value: `${margenPct}%`,
      color: margenPct < 0 ? COLORS.danger : COLORS.success,
    },
  ]);

  drawBlockHeader(doc, `VENTAS POR DÍA (${byDay.length})`);
  drawTable(doc, {
    columns: [
      {
        key: 'fecha',
        label: 'Fecha',
        width: 90,
        format: (r) => formatDateOnly(r.fecha),
      },
      { key: 'count', label: 'Ventas', width: 60, align: 'right' },
      {
        key: 'total',
        label: 'Total',
        width: 100,
        align: 'right',
        format: (r) => formatCurrency(r.total),
      },
      {
        key: 'margen',
        label: 'Margen',
        width: 100,
        align: 'right',
        danger: true,
        format: (r) => formatCurrency(r.margen),
      },
    ],
    rows: byDay,
    emptyMessage: '(Sin ventas en el rango)',
  });

  drawBlockHeader(doc, `VENTAS POR PRODUCTO (${byProduct.length})`);
    drawTable(doc, {
      columns: [
        { key: 'sku', label: 'SKU', width: 55 },
        { key: 'name', label: 'Producto', width: 130 },
        {
          key: 'qty_sold',
          label: 'Cant.',
          width: 55,
          align: 'right',
          format: (r) => formatNumber(r.qty_sold, 2),
        },
        {
          key: 'total',
          label: 'Total',
          width: 65,
          align: 'right',
          format: (r) => formatCurrency(r.total),
        },
        {
          key: 'costo_peps',
          label: 'Costo PEPS',
          width: 65,
          align: 'right',
          format: (r) => formatCurrency(r.costo_peps),
        },
        {
          key: 'margen',
          label: 'Margen',
          width: 65,
          align: 'right',
          danger: true,
          format: (r) => formatCurrency(r.margen),
        },
      ],
      rows: byProduct,
      emptyMessage: '(Sin productos vendidos)',
    });

  drawBlockHeader(doc, `DETALLE DE VENTAS (${items.length})`);
    drawTable(doc, {
      columns: [
        { key: 'id', label: 'N°', width: 20, format: (r) => `#${r.id}` },
        {
          key: 'created_at',
          label: 'Fecha',
          width: 65,
          format: (r) => formatDateOnly(r.created_at),
        },
        {
          key: 'customer_name',
          label: 'Cliente',
          width: 112,
          format: (r) => r.customer_name || '—',
        },
        {
          key: 'subtotal',
          label: 'Subtotal',
          width: 48,
          align: 'right',
          format: (r) => formatCurrency(r.subtotal),
        },
        {
          key: 'discount',
          label: 'Desc.',
          width: 42,
          align: 'right',
          format: (r) => formatCurrency(r.discount),
        },
        {
          key: 'total',
          label: 'Total',
          width: 48,
          align: 'right',
          format: (r) => formatCurrency(r.total),
        },
        {
          key: 'costo_peps_total',
          label: 'Costo PEPS',
          width: 48,
          align: 'right',
          format: (r) => formatCurrency(r.costo_peps_total),
        },
        {
          key: 'margen',
          label: 'Margen',
          width: 48,
          align: 'right',
          danger: true,
          format: (r) => formatCurrency(r.margen),
        },
      ],
      rows: items,
      emptyMessage: '(Sin ventas en el rango)',
    });

  finalizePdf(doc, res, 'Reporte de Ventas');
};

export default { streamSalesPdf };
