/**
 * @file /src/views/pdf/pdf.utils.js
 * @description Helpers compartidos para vistas PDF de reportes.
 * Reutiliza patrones de purchase.view.js (COLORS, drawBlockHeader, etc.).
 */

import PDFDocument from 'pdfkit';

export const MARGIN = 50;

export const COLORS = {
  primary: '#1a3a5c',
  danger: '#a02020',
  success: '#1a6b3a',
  muted: '#666666',
  light: '#888888',
  border: '#cccccc',
  bgBlock: '#f5f5f5',
  bgDanger: '#fdf0f0',
};

// ============================================================
// Formatters
// ============================================================

export const formatNumber = (n, decimals = 2) => {
  const num = Number(n);
  if (Number.isNaN(num))
    return decimals === 0 ? '0' : '0,' + '0'.repeat(decimals);
  return num.toLocaleString('es-VE', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
};

export const formatMoney = (n) => {
  const num = Number(n);
  if (Number.isNaN(num)) return '0,00';
  return num.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });
};

export const formatCurrency = (n, currency = 'VES') => {
  const num = Number(n);
  if (Number.isNaN(num)) return `${currency} 0,00`;
  try {
    return new Intl.NumberFormat('es-VE', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(num);
  } catch {
    return `${currency} ${num.toFixed(2)}`;
  }
};

export const formatDate = (iso) => {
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

export const formatDateOnly = (iso) => {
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

export const dateStamp = () => new Date().toISOString().slice(0, 10);

// ============================================================
// HTTP headers
// ============================================================

export const setPdfHeaders = (res, filename) => {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
};

// ============================================================
// PDF creation
// ============================================================

export const createPdfDoc = (info = {}) => {
  return new PDFDocument({
    size: 'A4',
    margin: MARGIN,
    bufferPages: true,
    info: {
      Author: 'PWA Inventario Fiscal',
      Creator: 'Inventario Fiscal PWA',
      ...info,
    },
  });
};

// ============================================================
// Drawing primitives
// ============================================================

export const HR = (doc, color = COLORS.border) => {
  doc
    .strokeColor(color)
    .lineWidth(0.5)
    .moveTo(MARGIN, doc.y)
    .lineTo(doc.page.width - MARGIN, doc.y)
    .stroke();
  doc.moveDown(0.5);
};

export const ensureSpace = (doc, needed = 80) => {
  if (doc.y + needed > doc.page.height - MARGIN - 30) {
    doc.addPage();
  }
};

export const drawBlockHeader = (doc, title, opts = {}) => {
  const bg = opts.danger ? COLORS.bgDanger : COLORS.bgBlock;
  const color = opts.danger ? COLORS.danger : COLORS.primary;

  const y = doc.y;
  doc.rect(MARGIN, y, doc.page.width - MARGIN * 2, 22).fill(bg);
  doc
    .fillColor(color)
    .font('Helvetica-Bold')
    .fontSize(11)
    .text(title, MARGIN + 8, y + 6);
  doc.y = y + 28;
  doc.x = MARGIN;
  doc.fillColor('black');
};

export const keyValue = (doc, key, value, opts = {}) => {
  const startY = doc.y;
  const keyX = MARGIN + 8;
  const valX = MARGIN + 165;
  const keyColor = opts.muted ? COLORS.muted : '#333333';
  const valColor = opts.emphasis ? COLORS.danger : 'black';

  doc
    .fillColor(keyColor)
    .font('Helvetica-Bold')
    .fontSize(9)
    .text(key, keyX, startY, { width: 150 });

  doc
    .fillColor(valColor)
    .font(opts.emphasis ? 'Helvetica-Bold' : 'Helvetica')
    .fontSize(10)
    .text(String(value ?? '—'), valX, startY);

  doc.y = startY + 14;
  doc.x = MARGIN;
};

export const drawHeader = (doc, opts = {}) => {
  doc
    .fillColor(COLORS.primary)
    .font('Helvetica-Bold')
    .fontSize(18)
    .text(opts.title || '', MARGIN, MARGIN);

  doc
    .fillColor(COLORS.muted)
    .font('Helvetica')
    .fontSize(9)
    .text(`Generado: ${formatDate(new Date().toISOString())}`, {
      align: 'right',
    });

  if (opts.subtitle) {
    doc.moveDown(0.3);
    doc
      .fillColor('black')
      .font('Helvetica')
      .fontSize(10)
      .text(opts.subtitle, MARGIN);
  }

  doc.moveDown(0.5);
  HR(doc, COLORS.primary);
};

export const drawSummaryGrid = (doc, items) => {
  const gridY = doc.y;
  const colW = (doc.page.width - MARGIN * 2) / items.length;

  items.forEach((item, idx) => {
    const x = MARGIN + idx * colW;
    doc
      .fillColor(COLORS.muted)
      .font('Helvetica-Bold')
      .fontSize(7.5)
      .text(String(item.label).toUpperCase(), x, gridY, {
        width: colW - 4,
        align: 'center',
      });
    doc
      .fillColor(item.color || COLORS.primary)
      .font('Helvetica-Bold')
      .fontSize(13)
      .text(String(item.value), x, gridY + 12, {
        width: colW - 4,
        align: 'center',
      });
  });

  doc.y = gridY + 44;
  doc.x = MARGIN;
};

export const drawTable = (doc, opts = {}) => {
  const { columns = [], rows = [], emptyMessage = '(Sin datos)' } = opts;
  if (!columns.length) return;

  if (!rows || rows.length === 0) {
    ensureSpace(doc, 20);
    doc
      .fillColor(COLORS.light)
      .font('Helvetica-Oblique')
      .fontSize(9)
      .text(emptyMessage, MARGIN + 8, doc.y);
    doc.moveDown(0.3);
    return;
  }

  const startX = MARGIN + 8;
  const gap = 3;
  const positions = [];
  let x = startX;
  for (const col of columns) {
    positions.push(x);
    x += col.width + gap;
  }

  // Header row
  ensureSpace(doc, 24);
  const headerY = doc.y;
  const headerH = 16;
  doc
    .rect(startX - 4, headerY, doc.page.width - MARGIN * 2, headerH)
    .fill(COLORS.bgBlock);

   doc.fillColor(COLORS.primary).font('Helvetica-Bold').fontSize(8);
   columns.forEach((col, idx) => {
     doc.text(col.label, positions[idx], headerY + 4, {
       width: col.width,
       align: col.align || 'left',
       ellipsis: true,
       lineBreak: false,
       height: headerH - 4,
     });
   });

  doc.y = headerY + headerH + 3;

  // Data rows
  const fontSize = 8;
  const rowH = 13;

  for (const row of rows) {
    ensureSpace(doc, rowH + 14);
    const y = doc.y;

    columns.forEach((col, idx) => {
      let value =
        typeof col.format === 'function'
          ? col.format(row)
          : (row[col.key] ?? '—');

      let color = 'black';
      if (col.danger) {
        const raw = Number(row[col.key]);
        if (!Number.isNaN(raw) && raw < 0) color = COLORS.danger;
      }
      if (col.success) {
        const raw = Number(row[col.key]);
        if (!Number.isNaN(raw) && raw > 0) color = COLORS.success;
      }

           doc
             .fillColor(color)
             .font('Helvetica')
             .fontSize(fontSize)
             .text(String(value), positions[idx], y, {
               width: col.width,
               align: col.align || 'left',
               ellipsis: true,
               lineBreak: false,
               height: rowH - 2,
             });
    });

    doc.y = y + rowH;
  }

  doc.y += 6;
  doc.x = MARGIN;
};

export const finalizePdf = (
  doc,
  res,
  footerLabel = 'PWA Inventario Fiscal',
) => {
  const range = doc.bufferedPageRange();
  const total = range.count;

  for (let i = 0; i < total; i++) {
    doc.switchToPage(range.start + i);
    const footerY = doc.page.height - MARGIN - 15;
    doc
      .fillColor(COLORS.light)
      .font('Helvetica-Oblique')
      .fontSize(7.5)
      .text(
        `${footerLabel} · Página ${i + 1} de ${total} · Generado: ${formatDate(new Date().toISOString())}`,
        MARGIN,
        footerY,
        { width: doc.page.width - MARGIN * 2, align: 'center' },
      );
  }

  doc.end();
};
