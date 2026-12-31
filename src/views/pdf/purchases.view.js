/**
 * @file /src/views/pdf/purchases.view.js
 * @description PDF del reporte de compras: summary + por proveedor + items
 * con campos fiscales visibles.
 */

import {
  MARGIN,
  COLORS,
  formatNumber,
  formatCurrency,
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

export const streamPurchasesPdf = (res, data) => {
  setPdfHeaders(res, `reporte-compras-${dateStamp()}.pdf`);

  const doc = createPdfDoc({
    Title: 'Reporte de Compras',
    Subject: 'Compras con campos fiscales',
  });
  doc.pipe(res);

  const summary = data.summary || {};
  const items = data.items || [];
  const bySupplier = summary.by_supplier || [];
  const filters = data.filters || {};

  const subtitleParts = [];
  if (filters.fecha_desde) subtitleParts.push(`Desde ${filters.fecha_desde}`);
  if (filters.fecha_hasta) subtitleParts.push(`Hasta ${filters.fecha_hasta}`);
  if (filters.supplier_rif) subtitleParts.push(`RIF ${filters.supplier_rif}`);
  const subtitle =
    subtitleParts.length > 0 ? subtitleParts.join(' · ') : 'Todas las compras';

  drawHeader(doc, {
    title: 'REPORTE DE COMPRAS',
    subtitle,
  });

  drawSummaryGrid(doc, [
    { label: 'Compras', value: String(summary.total_purchases || 0) },
    {
      label: 'Subtotal',
      value: formatCurrency(summary.total_subtotal_base || 0),
    },
    { label: 'IVA', value: formatCurrency(summary.total_iva || 0) },
    { label: 'Flete', value: formatCurrency(summary.total_freight || 0) },
    {
      label: 'Total',
      value: formatCurrency(summary.total_amount || 0),
      color: COLORS.primary,
    },
  ]);

  drawBlockHeader(doc, `COMPRAS POR PROVEEDOR (${bySupplier.length})`);
   drawTable(doc, {
     columns: [
       { key: 'supplier_rif', label: 'RIF', width: 90 },
       { key: 'supplier_legal_name', label: 'Razón social', width: 220 },
       { key: 'count', label: 'Compras', width: 50, align: 'right' },
       {
         key: 'total',
         label: 'Total',
         width: 80,
         align: 'right',
         format: (r) => formatCurrency(r.total),
       },
     ],
     rows: bySupplier,
     emptyMessage: '(Sin proveedores)',
   });

  drawBlockHeader(doc, `COMPRAS (${items.length})`);
    drawTable(doc, {
      columns: [
        { key: 'id', label: 'N°', width: 18, format: (r) => `#${r.id}` },
        {
          key: 'issue_date',
          label: 'Fecha',
          width: 44,
          format: (r) => formatDateOnly(r.issue_date),
        },
        {
          key: 'supplier_rif',
          label: 'RIF',
          width: 54,
          format: (r) => r.supplier_rif,
        },
        {
          key: 'supplier_legal_name',
          label: 'Proveedor',
          width: 110,
          format: (r) => r.supplier_legal_name,
        },
        {
          key: 'invoice_number',
          label: 'Factura',
          width: 36,
          format: (r) => r.invoice_number,
        },
        {
          key: 'control_number',
          label: 'Control',
          width: 46,
          format: (r) => r.control_number,
        },
        {
          key: 'subtotal_base',
          label: 'Subtotal',
          width: 50,
          align: 'right',
          format: (r) => formatCurrency(r.subtotal_base),
        },
        {
          key: 'total',
          label: 'Total',
          width: 50,
          align: 'right',
          format: (r) => formatCurrency(r.total),
        },
        {
          key: 'items_count',
          label: 'Ítems',
          width: 18,
          align: 'right',
        },
      ],
      rows: items,
      emptyMessage: '(Sin compras en el rango)',
    });

  finalizePdf(doc, res, 'Reporte de Compras');
};

export default { streamPurchasesPdf };
