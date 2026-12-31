/**
 * @file /public/js/views/sales/saleDetail.view.js
 * @description Vista de detalle de venta. Muestra items con `costo_peps` por
 * item, totales y `margen` (badge success/danger).
 *
 * Ventas son INMUTABLES — no hay botón editar/eliminar.
 */

import { h, clear } from '../../utils/dom.js';
import {
  formatCurrency,
  formatNumber,
  formatDateTime,
} from '../../utils/format.js';

/**
 * @param {HTMLElement} mount
 * @param {{
 *   sale: object,
 *   items: Array<object>,
 *   onBack?: () => void
 * }} opts
 */
export const renderSaleDetail = (mount, opts = {}) => {
  clear(mount);
  const s = opts.sale || {};
  const items = Array.isArray(opts.items) ? opts.items : [];
  const cur = s.currency_code || 'VES';

  // ============ Header ============
  const header = h('div', { class: 'page-header' }, [
    h('div', {}, [
      h('h1', { class: 'page-title' }, [`Venta #${s.id ?? '?'}`]),
      h(
        'p',
        { class: 'form-hint', style: { margin: '0.25rem 0 0 0' } },
        [
          s.created_at ? `Registrada ${formatDateTime(s.created_at)}` : null,
          s.customer_id ? ` · Cliente #${s.customer_id}` : null,
        ].filter(Boolean),
      ),
    ]),
    h('div', { class: 'page-actions' }, [
      h(
        'button',
        {
          class: 'btn btn--ghost',
          type: 'button',
          onClick: () => opts.onBack?.(),
        },
        ['← Volver'],
      ),
    ]),
  ]);

  // ============ Tabla de items ============
  const itemsCard = h('div', { class: 'card' }, [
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
                h('th', { class: 'num' }, ['Precio unit.']),
                h('th', { class: 'num' }, ['Subtotal']),
                h('th', { class: 'num' }, ['Costo PEPS']),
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

  // ============ Totales + margen ============
  const summaryCard = h('div', { class: 'card' }, [
    h('div', { class: 'card__header' }, [
      h('h2', { class: 'card__title' }, ['Totales']),
    ]),
    ...renderSummaryRows(s, cur),
  ]);

  // ============ Notas ============
  const notesCard = s.notes
    ? h('div', { class: 'card' }, [
        h('div', { class: 'card__header' }, [
          h('h2', { class: 'card__title' }, ['Notas']),
        ]),
        h('p', { style: { margin: 0 } }, [s.notes]),
      ])
    : null;

  mount.appendChild(
    h(
      'div',
      { class: 'page' },
      [header, itemsCard, summaryCard, notesCard].filter(Boolean),
    ),
  );
};

// ============ Helpers ============

const renderItemRow = (it, cur) => {
  const qtyPres = Number(it.qty_presentation) || 0;
  const factor = Number(it.factor) || 0;
  const qtyBase = Number(it.qty_base) || 0;

  const qtyCell = h(
    'td',
    { class: 'num' },
    [
      h('div', { style: { fontFamily: 'var(--font-mono)' } }, [
        formatNumber(qtyPres, 4),
      ]),
      factor && factor !== 1
        ? h('div', { class: 'form-hint', style: { fontSize: '0.7rem' } }, [
            `×${factor} = ${formatNumber(qtyBase, 4)}`,
          ])
        : null,
    ].filter(Boolean),
  );

  return h('tr', {}, [
    h('td', {}, [`Producto #${it.product_id ?? '?'}`]),
    h('td', {}, [it.presentation_name || '—']),
    qtyCell,
    h('td', { class: 'num' }, [formatCurrency(it.unit_price, cur)]),
    h('td', { class: 'num' }, [formatCurrency(it.subtotal, cur)]),
    h('td', { class: 'num' }, [
      h(
        'span',
        { style: { fontFamily: 'var(--font-mono)', fontWeight: 600 } },
        [formatCurrency(it.costo_peps, cur)],
      ),
    ]),
  ]);
};

const renderSummaryRows = (s, cur) => {
  const row = (label, value, bold = false) =>
    h(
      'div',
      {
        style: {
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: bold ? '0.5rem 0' : '0.25rem 0',
          fontWeight: bold ? '700' : '400',
          fontSize: bold ? '1.05rem' : '0.875rem',
          borderTop: bold ? '1px solid var(--color-border)' : 'none',
          marginTop: bold ? '0.25rem' : '0',
        },
      },
      [
        h('span', {}, [label]),
        h('span', { style: { fontFamily: 'var(--font-mono)' } }, [value]),
      ],
    );

  const margenVal = Number(s.margen) || 0;
  const margenBadge = h(
    'span',
    {
      class: `badge ${margenVal < 0 ? 'badge--danger' : 'badge--success'}`,
    },
    [formatCurrency(margenVal, cur)],
  );

  return [
    row('Subtotal', formatCurrency(s.subtotal, cur)),
    row('Descuento', formatCurrency(s.discount, cur)),
    row('TOTAL', formatCurrency(s.total, cur), true),
    row('Costo PEPS total', formatCurrency(s.costo_peps_total, cur)),
    h(
      'div',
      {
        style: {
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '0.5rem 0',
          borderTop: '1px solid var(--color-border)',
          marginTop: '0.25rem',
        },
      },
      [h('span', { style: { fontWeight: 700 } }, ['MARGEN']), margenBadge],
    ),
  ];
};

export default renderSaleDetail;
