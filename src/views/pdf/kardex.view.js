/**
 * @file /src/views/pdf/kardex.view.js
 * @description PDF del kardex de un producto: info + summary + movimientos
 * con running_balance.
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
  keyValue,
  finalizePdf,
} from './pdf.utils.js';

export const streamKardexPdf = (res, data) => {
  setPdfHeaders(
    res,
    `kardex-${data.product?.sku || 'producto'}-${dateStamp()}.pdf`,
  );

  const doc = createPdfDoc({
    Title: `Kardex ${data.product?.sku || ''}`,
    Subject: `Movimientos de ${data.product?.name || ''}`,
  });
  doc.pipe(res);

  const product = data.product || {};
  const summary = data.summary || {};
  const movements = data.movements || [];
  const filters = data.filters || {};

  drawHeader(doc, {
    title: 'KARDEX',
    subtitle: `${product.sku || ''} — ${product.name || ''}`,
  });

  // Product info block
  drawBlockHeader(doc, 'PRODUCTO');
  keyValue(doc, 'SKU', product.sku, { emphasis: true });
  keyValue(doc, 'Nombre', product.name, { emphasis: true });
  keyValue(doc, 'Unidad base', product.base_unit || 'UND', { muted: true });
  if (filters.fecha_desde || filters.fecha_hasta) {
    keyValue(
      doc,
      'Rango de fechas',
      `${filters.fecha_desde || '(inicio)'} → ${filters.fecha_hasta || '(hoy)'}`,
      { muted: true },
    );
  }
  doc.moveDown(0.5);

  // Summary
  drawBlockHeader(doc, 'RESUMEN DEL PERÍODO');
  drawSummaryGrid(doc, [
    {
      label: 'Saldo inicial',
      value: formatNumber(summary.opening_balance || 0, 2),
    },
    {
      label: 'Saldo final',
      value: formatNumber(summary.closing_balance || 0, 2),
      color: COLORS.primary,
    },
    {
      label: 'Total entradas',
      value: formatNumber(summary.total_in || 0, 2),
      color: COLORS.success,
    },
    {
      label: 'Total salidas',
      value: formatNumber(summary.total_out || 0, 2),
      color: COLORS.danger,
    },
    {
      label: 'Movimientos',
      value: String(summary.total_movements || 0),
    },
  ]);

  // Movements table
  drawBlockHeader(doc, `MOVIMIENTOS (${movements.length})`);
    drawTable(doc, {
      columns: [
        {
          key: 'created_at',
          label: 'Fecha',
          width: 55,
          format: (m) => formatDateOnly(m.created_at),
        },
        {
          key: 'tipo',
          label: 'Tipo',
          width: 65,
          format: (m) => m.tipo,
        },
        {
          key: 'qty_base',
          label: 'Cantidad',
          width: 45,
          align: 'right',
          format: (m) => {
            const qty = Number(m.qty_base) || 0;
            const sign = [
              'compra',
              'ajuste_positivo',
              'devolucion_cliente',
            ].includes(m.tipo)
              ? '+'
              : '−';
            return `${sign}${formatNumber(qty, 2)}`;
          },
        },
        {
          key: 'unit_cost',
          label: 'Costo u.',
          width: 50,
          align: 'right',
          format: (m) =>
            m.unit_cost != null ? formatCurrency(m.unit_cost) : '—',
        },
        {
          key: 'total_cost',
          label: 'Total',
          width: 50,
          align: 'right',
          format: (m) =>
            m.total_cost != null ? formatCurrency(m.total_cost) : '—',
        },
        {
          key: 'reference_type',
          label: 'Ref.',
          width: 55,
          format: (m) =>
            m.reference_type && m.reference_id
              ? `${m.reference_type.slice(0, 8)} #${m.reference_id}`
              : '—',
        },
        {
          key: 'user',
          label: 'Usuario',
          width: 55,
          format: (m) => (m.user ? m.user.nombre || m.user.email : '—'),
        },
        {
          key: 'running_balance',
          label: 'Saldo',
          width: 45,
          align: 'right',
          format: (m) => formatNumber(m.running_balance, 2),
        },
      ],
      rows: movements,
      emptyMessage: '(Sin movimientos en el rango)',
    });

  finalizePdf(doc, res, 'Kardex');
};

export default { streamKardexPdf };
