/**
 * @file /public/js/views/purchases/purchaseDetail.view.js
 * @description Vista de detalle de compra. 2 bloques visualmente diferenciados
 * (fiscal inmutable rojizo + metadata gris) coherentes con el PDF + tabla
 * de items + totales + botón Descargar PDF.
 *
 * Compras son INMUTABLES — no hay botón editar/eliminar.
 */

import { h, clear } from '../../utils/dom.js';
import {
  formatCurrency,
  formatNumber,
  formatDateTime,
} from '../../utils/format.js';
import { renderFiscalBlockReadonly } from './fiscalBlock.view.js';
import { renderMetadataBlockReadonly } from './metadataBlock.view.js';

/**
 * @param {HTMLElement} mount
 * @param {{
 *   purchase: object,
 *   fiscal: object,
 *   items: Array<object>,
 *   metadata: Array<{ key: string, value: string }>,
 *   pdfUrl: string,
 *   onBack?: () => void,
 * }} opts
 */
export const renderPurchaseDetail = (mount, opts = {}) => {
  clear(mount);
  const p = opts.purchase || {};
  const fiscal = opts.fiscal || {};
  const items = Array.isArray(opts.items) ? opts.items : [];
  const metadata = Array.isArray(opts.metadata) ? opts.metadata : [];
  const cur = p.currency_code || 'VES';

  // ============ Header ============
  const header = h('div', { class: 'page-header' }, [
    h('div', {}, [
      h('h1', { class: 'page-title' }, [
        `Compra #${p.id ?? '?'} — ${fiscal.invoice_number || 'sin factura'}`,
      ]),
      h(
        'p',
        { class: 'form-hint', style: { margin: '0.25rem 0 0 0' } },
        [
          `Emitida el ${fiscal.issue_date || '—'}`,
          p.created_at ? ` · Registrada ${formatDateTime(p.created_at)}` : null,
        ].filter(Boolean),
      ),
    ]),
    h(
      'div',
      { class: 'page-actions' },
      [
        h(
          'button',
          {
            class: 'btn btn--ghost',
            type: 'button',
            onClick: () => opts.onBack?.(),
          },
          ['← Volver'],
        ),
        opts.pdfUrl
          ? h(
              'a',
              {
                class: 'btn btn--primary',
                href: opts.pdfUrl,
                target: '_blank',
                rel: 'noopener',
              },
              ['📄 Descargar PDF'],
            )
          : null,
      ].filter(Boolean),
    ),
  ]);

  // ============ Bloque fiscal (readonly) ============
  const fiscalBlock = renderFiscalBlockReadonly(fiscal);

  // ============ Tabla de items ============
  const itemsTable = h('div', { class: 'card' }, [
    h('div', { class: 'card__header' }, [
      h('h2', { class: 'card__title' }, [`Ítems (${items.length})`]),
    ]),
    items.length === 0
      ? h('div', { class: 'empty-state' }, [
          h('p', { class: 'empty-state__hint' }, ['Sin ítems registrados.']),
        ])
      : h('div', { class: 'table-wrapper' }, [
          h('table', { class: 'table' }, [
            h('thead', {}, [
              h('tr', {}, [
                h('th', {}, ['Producto']),
                h('th', {}, ['Presentación']),
                h('th', { class: 'num' }, ['Cantidad']),
                h('th', { class: 'num' }, ['Costo unit. · IVA']),
                h('th', { class: 'num' }, ['Subtotal · IVA']),
                h('th', { class: 'num' }, ['Costo real/u']),
              ]),
            ]),
            h(
              'tbody',
              {},
              items.map((it) => renderItemRow(it, cur)),
            ),
          ]),
        ]),
  ]);

  // ============ Totales ============
  const summaryCard = h('div', { class: 'card' }, [
    h('div', { class: 'card__header' }, [
      h('h2', { class: 'card__title' }, ['Totales']),
    ]),
    ...renderSummaryRows(p, cur),
  ]);

  // ============ Bloque metadata (readonly) ============
  const metadataBlock = renderMetadataBlockReadonly(metadata);

  // ============ Montaje ============
  mount.appendChild(
    h('div', { class: 'page' }, [
      header,
      fiscalBlock,
      itemsTable,
      summaryCard,
      metadataBlock,
    ]),
  );
};

// ============ Helpers ============

const renderItemRow = (it, cur) => {
  const productLabel =
    it.product_name || it.product_sku || `Producto #${it.product_id ?? '?'}`;

  // Cantidad: "2 CAJA (×12 = 24 UND)" o solo "24" si no hay factor
  const qtyCell = h(
    'td',
    { class: 'num' },
    [
      h('div', { style: { fontFamily: 'var(--font-mono)' } }, [
        formatNumber(it.qty_presentation ?? it.qty_base, 4),
      ]),
      it.factor && Number(it.factor) !== 1
        ? h('div', { class: 'form-hint', style: { fontSize: '0.7rem' } }, [
            `×${it.factor} = ${formatNumber(it.qty_base, 4)}`,
          ])
        : null,
    ].filter(Boolean),
  );

  // Costo unit. + IVA % en la misma celda
  const costCell = h('td', { class: 'num' }, [
    h('div', { style: { fontFamily: 'var(--font-mono)' } }, [
      formatCurrency(it.unit_cost, cur),
    ]),
    Number(it.iva_rate) > 0
      ? h('div', { class: 'form-hint', style: { fontSize: '0.7rem' } }, [
          `IVA ${formatNumber(it.iva_rate, 2)}%`,
        ])
      : h('div', { class: 'form-hint', style: { fontSize: '0.7rem' } }, [
          'Exento',
        ]),
  ]);

  // Subtotal + IVA amount en la misma celda
  const subtotalCell = h(
    'td',
    { class: 'num' },
    [
      h('div', { style: { fontFamily: 'var(--font-mono)' } }, [
        formatCurrency(it.subtotal_base, cur),
      ]),
      Number(it.iva_amount) > 0
        ? h('div', { class: 'form-hint', style: { fontSize: '0.7rem' } }, [
            `+ ${formatCurrency(it.iva_amount, cur)}`,
          ])
        : null,
    ].filter(Boolean),
  );

  // Costo real unitario (incluye IVA + flete prorrateado)
  const realCostCell = h('td', { class: 'num' }, [
    h('div', { style: { fontFamily: 'var(--font-mono)', fontWeight: '600' } }, [
      formatCurrency(it.costo_real_unitario, cur),
    ]),
  ]);

  return h('tr', {}, [
    h('td', {}, [productLabel]),
    h('td', {}, [it.presentation_name || it.presentation || '—']),
    qtyCell,
    costCell,
    subtotalCell,
    realCostCell,
  ]);
};

const renderSummaryRows = (p, cur) => {
  const row = (label, value, opts = {}) =>
    h(
      'div',
      {
        style: {
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: opts.bold ? '0.5rem 0' : '0.25rem 0',
          fontWeight: opts.bold ? '700' : '400',
          fontSize: opts.bold ? '1.05rem' : '0.875rem',
          borderTop: opts.bold ? '1px solid var(--color-border)' : 'none',
          marginTop: opts.bold ? '0.25rem' : '0',
        },
      },
      [
        h('span', {}, [label]),
        h('span', { style: { fontFamily: 'var(--font-mono)' } }, [value]),
      ],
    );

  return [
    row('Subtotal base', formatCurrency(p.subtotal_base, cur)),
    row('IVA total', formatCurrency(p.iva_total, cur)),
    row('Flete', formatCurrency(p.freight_cost, cur)),
    row('TOTAL', formatCurrency(p.total, cur), { bold: true }),
    p.exchange_rate
      ? h('p', { class: 'form-hint', style: { marginTop: '0.75rem' } }, [
          `Tasa de cambio: ${formatNumber(p.exchange_rate, 4)}`,
        ])
      : null,
  ].filter(Boolean);
};

export default renderPurchaseDetail;
