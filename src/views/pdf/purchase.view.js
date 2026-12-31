/**
 * @file /src/views/pdf/purchase.view.js
 * @description Vista PDF de compra (PDFKit). Expone 2 bloques diferenciados (§6.3):
 *   1. Datos Fiscales (inmutables) — 5 campos + usuario registrador + timestamp
 *   2. Datos Adicionales (N) — metadata clave-valor con quién la creó
 * Además: header, tabla de ítems, totales, footer con generación.
 */

import PDFDocument from 'pdfkit';

const MARGIN = 50;
const COLORS = {
  primary: '#1a3a5c',
  danger: '#a02020',
  muted: '#666666',
  light: '#888888',
  border: '#cccccc',
  bgBlock: '#f5f5f5',
  bgDanger: '#fdf0f0',
};

const formatMoney = (n) => {
  const num = Number(n);
  if (Number.isNaN(num)) return '0.00';
  return num.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });
};

const formatDate = (iso) => {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    return d.toLocaleString('es-VE', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(iso);
  }
};

const formatDateOnly = (iso) => {
  if (!iso) return '';
  if (typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}/.test(iso)) {
    return iso.slice(0, 10);
  }
  try {
    const d = new Date(iso);
    return d.toISOString().slice(0, 10);
  } catch {
    return String(iso);
  }
};

const HR = (doc, color = COLORS.border) => {
  doc
    .strokeColor(color)
    .lineWidth(0.5)
    .moveTo(MARGIN, doc.y)
    .lineTo(doc.page.width - MARGIN, doc.y)
    .stroke();
  doc.moveDown(0.5);
};

const drawBlockHeader = (doc, title, opts = {}) => {
  const bg = opts.danger ? COLORS.bgDanger : COLORS.bgBlock;
  const color = opts.danger ? COLORS.danger : COLORS.primary;

  const y = doc.y;
  doc.rect(MARGIN, y, doc.page.width - MARGIN * 2, 22).fill(bg);
  doc
    .fillColor(color)
    .font('Helvetica-Bold')
    .fontSize(11)
    .text(title, MARGIN + 8, y + 6);
  doc.moveDown(0.5);
  doc.fillColor('black');
};

const keyValue = (doc, key, value, opts = {}) => {
  const keyX = MARGIN + 8;
  const valX = MARGIN + 165;
  const keyColor = opts.muted ? COLORS.muted : '#333333';
  const valColor = opts.emphasis ? COLORS.danger : 'black';

  doc
    .fillColor(keyColor)
    .font('Helvetica-Bold')
    .fontSize(9)
    .text(key, keyX, doc.y, { width: 150 });
  doc
    .fillColor(valColor)
    .font(opts.emphasis ? 'Helvetica-Bold' : 'Helvetica')
    .fontSize(10)
    .text(String(value ?? '—'), valX, doc.y - 12);
  doc.moveDown(0.15);
};

const ensureSpace = (doc, needed = 80) => {
  if (doc.y + needed > doc.page.height - MARGIN - 30) {
    doc.addPage();
  }
};

export const stream = (res, { purchase, items, metadata }) => {
  const doc = new PDFDocument({
    size: 'A4',
    margin: MARGIN,
    info: {
      Title: `Compra #${purchase.id}`,
      Author: 'PWA Inventario Fiscal',
      Subject: `Compra ${purchase.invoice_number}`,
    },
  });

  doc.pipe(res);

  // ============================================================
  // HEADER
  // ============================================================
  doc
    .fillColor(COLORS.primary)
    .font('Helvetica-Bold')
    .fontSize(18)
    .text('COMPRA DIRECTA', MARGIN, MARGIN);

  doc
    .fillColor(COLORS.muted)
    .font('Helvetica')
    .fontSize(9)
    .text(`Generado: ${formatDate(new Date().toISOString())}`, {
      align: 'right',
    });

  doc.moveDown(0.3);
  doc
    .fillColor('black')
    .font('Helvetica-Bold')
    .fontSize(12)
    .text(`Compra #${purchase.id}`, MARGIN);
  doc
    .fillColor(COLORS.muted)
    .font('Helvetica')
    .fontSize(9)
    .text(`Estado: ${purchase.status}`);
  doc.moveDown(0.8);
  HR(doc, COLORS.primary);

  // ============================================================
  // BLOQUE 1: DATOS FISCALES (INMUTABLES)
  // ============================================================
  drawBlockHeader(doc, 'DATOS FISCALES (INMUTABLES)', { danger: true });

  keyValue(doc, 'Razón social proveedor', purchase.supplier_legal_name, {
    emphasis: true,
  });
  keyValue(doc, 'RIF proveedor', purchase.supplier_rif, { emphasis: true });
  keyValue(doc, 'N° Factura', purchase.invoice_number, { emphasis: true });
  keyValue(doc, 'N° Control (SENIAT)', purchase.control_number, {
    emphasis: true,
  });
  keyValue(doc, 'Fecha emisión', formatDateOnly(purchase.issue_date), {
    emphasis: true,
  });
  keyValue(doc, 'Registrado por (ID)', String(purchase.created_by), {
    muted: true,
  });
  keyValue(doc, 'Registrado el', formatDate(purchase.created_at), {
    muted: true,
  });

  doc.moveDown(0.5);

  // ============================================================
  // BLOQUE 2: DATOS ADICIONALES (METADATA)
  // ============================================================
  const metaCount = metadata.length;
  drawBlockHeader(doc, `DATOS ADICIONALES (${metaCount})`);

  if (metaCount === 0) {
    doc
      .fillColor(COLORS.light)
      .font('Helvetica-Oblique')
      .fontSize(9)
      .text('(Sin datos adicionales)', MARGIN + 8);
    doc.moveDown(0.3);
  } else {
    for (const m of metadata) {
      ensureSpace(doc, 30);
      keyValue(doc, m.meta_key, m.meta_value);
      doc
        .fillColor(COLORS.light)
        .font('Helvetica-Oblique')
        .fontSize(7.5)
        .text(
          `Creado por user ${m.created_by} · ${formatDate(m.created_at)}`,
          MARGIN + 165,
          doc.y - 8,
        );
      doc.moveDown(0.2);
    }
  }

  doc.moveDown(0.5);
  HR(doc, COLORS.border);

  // ============================================================
  // BLOQUE 3: ÍTEMS
  // ============================================================
  drawBlockHeader(doc, `ÍTEMS (${items.length})`);

  const colX = {
    pres: MARGIN + 8,
    qtyPres: MARGIN + 95,
    factor: MARGIN + 135,
    qtyBase: MARGIN + 175,
    unitCost: MARGIN + 225,
    ivaRate: MARGIN + 285,
    subtotal: MARGIN + 325,
    iva: MARGIN + 385,
    costReal: MARGIN + 435,
  };

  const fontSize = 8;
  const rowHeight = 14;

  ensureSpace(doc, 60);
  const headerY = doc.y;
  doc
    .fillColor(COLORS.primary)
    .font('Helvetica-Bold')
    .fontSize(fontSize)
    .text('Presentación', colX.pres, headerY, { width: 85 })
    .text('Cant.', colX.qtyPres, headerY, { width: 38 })
    .text('Factor', colX.factor, headerY, { width: 38 })
    .text('Cant.Base', colX.qtyBase, headerY, { width: 48 })
    .text('Costo Unit.', colX.unitCost, headerY, { width: 58 })
    .text('IVA%', colX.ivaRate, headerY, { width: 38 })
    .text('Subtotal', colX.subtotal, headerY, { width: 58 })
    .text('IVA', colX.iva, headerY, { width: 48 })
    .text('Costo Real', colX.costReal, headerY, { width: 60 });

  doc.y = headerY + rowHeight;
  HR(doc, COLORS.border);

  for (const it of items) {
    ensureSpace(doc, rowHeight + 20);
    const y = doc.y;

    doc
      .fillColor('black')
      .font('Helvetica')
      .fontSize(fontSize)
      .text(it.presentation_name, colX.pres, y, { width: 85, ellipsis: true })
      .text(formatMoney(it.qty_presentation), colX.qtyPres, y, {
        width: 38,
        align: 'right',
      })
      .text(formatMoney(it.factor), colX.factor, y, {
        width: 38,
        align: 'right',
      })
      .text(formatMoney(it.qty_base), colX.qtyBase, y, {
        width: 48,
        align: 'right',
      })
      .text(formatMoney(it.unit_cost), colX.unitCost, y, {
        width: 58,
        align: 'right',
      })
      .text(formatMoney(it.iva_rate), colX.ivaRate, y, {
        width: 38,
        align: 'right',
      })
      .text(formatMoney(it.subtotal_base), colX.subtotal, y, {
        width: 58,
        align: 'right',
      })
      .text(formatMoney(it.iva_amount), colX.iva, y, {
        width: 48,
        align: 'right',
      })
      .text(formatMoney(it.costo_real_unitario), colX.costReal, y, {
        width: 60,
        align: 'right',
      });

    doc.y = y + rowHeight;
  }

  doc.moveDown(0.5);

  // ============================================================
  // BLOQUE 4: TOTALES
  // ============================================================
  ensureSpace(doc, 120);
  HR(doc, COLORS.primary);

  const totalX = doc.page.width - MARGIN - 180;
  const totalValX = doc.page.width - MARGIN - 80;
  const totals = [
    ['Subtotal base', purchase.subtotal_base],
    ['IVA', purchase.iva_total],
    ['Flete', purchase.freight_cost],
  ];

  for (const [label, value] of totals) {
    const y = doc.y;
    doc
      .fillColor('black')
      .font('Helvetica')
      .fontSize(10)
      .text(label, totalX, y, { width: 100 })
      .text(formatMoney(value), totalValX, y, { width: 80, align: 'right' });
    doc.y = y + 14;
  }

  const totalY = doc.y;
  doc.rect(totalX - 8, totalY - 2, 188, 20).fill(COLORS.bgBlock);
  doc
    .fillColor(COLORS.primary)
    .font('Helvetica-Bold')
    .fontSize(11)
    .text('TOTAL', totalX, totalY + 2, { width: 100 })
    .text(
      `${formatMoney(purchase.total)} ${purchase.currency_code}`,
      totalValX,
      totalY + 2,
      { width: 80, align: 'right' },
    );
  doc.y = totalY + 24;

  // ============================================================
  // FOOTER
  // ============================================================
  const footerY = doc.page.height - MARGIN - 15;
  doc
    .fillColor(COLORS.light)
    .font('Helvetica-Oblique')
    .fontSize(7.5)
    .text(
      `Documento generado por PWA Inventario Fiscal · Compra #${purchase.id} · ${formatDate(new Date().toISOString())}`,
      MARGIN,
      footerY,
      { width: doc.page.width - MARGIN * 2, align: 'center' },
    );

  doc.end();
};

export default { stream };
