/**
 * @file /public/js/views/stock/reorder.view.js
 * @description Vista de productos bajo punto de reorden con `suggested_qty`.
 */

import { h, clear } from '../../utils/dom.js';
import { formatNumber } from '../../utils/format.js';

/**
 * @param {HTMLElement} mount
 * @param {{
 *   items?: Array,
 *   meta?: { page?: number, limit?: number, total?: number },
 *   query?: { category?: string, page?: number },
 *   onFilter?: (filters: { category: string }) => void,
 *   onPageChange?: (page: number) => void,
 *   error?: unknown
 * }} [opts]
 */
export const renderReorder = (mount, opts = {}) => {
  clear(mount);
  const items = Array.isArray(opts.items) ? opts.items : [];
  const meta = opts.meta ?? {};
  const query = opts.query ?? {};

  // ============ Filtros ============
  const categoryInput = h('input', {
    class: 'form-input',
    type: 'text',
    id: 'reorder-filter-category',
    placeholder: 'Categoría',
    value: query.category || '',
  });

  const filtersForm = h(
    'form',
    {
      class: 'card',
      onSubmit: (e) => {
        e.preventDefault();
        opts.onFilter?.({ category: categoryInput.value.trim() });
      },
    },
    [
      h('div', { class: 'form-field' }, [
        h('label', { class: 'form-label', for: 'reorder-filter-category' }, [
          'Categoría',
        ]),
        categoryInput,
      ]),
      h('div', { class: 'page-actions', style: { marginTop: '0.75rem' } }, [
        h('button', { class: 'btn btn--primary', type: 'submit' }, ['Filtrar']),
        h(
          'button',
          {
            class: 'btn btn--ghost',
            type: 'button',
            onClick: () => {
              categoryInput.value = '';
              opts.onFilter?.({ category: '' });
            },
          },
          ['Limpiar'],
        ),
      ]),
    ],
  );

  // ============ Header ============
  const header = h('div', { class: 'page-header' }, [
    h('h1', { class: 'page-title' }, ['Reorden']),
    h('div', { class: 'page-actions' }, [
      h('a', { class: 'btn btn--ghost', href: '#/stock' }, [
        '← Volver a stock',
      ]),
    ]),
  ]);

  // ============ Tabla / empty ============
  let content;
  if (opts.error && items.length === 0) {
    content = h('div', { class: 'card' }, [
      h('div', { class: 'empty-state' }, [
        h('h2', { class: 'empty-state__title' }, ['Error al cargar']),
        h('p', { class: 'empty-state__hint' }, [
          'No se pudo obtener la lista de reorden.',
        ]),
      ]),
    ]);
  } else if (items.length === 0) {
    content = h('div', { class: 'card' }, [
      h('div', { class: 'empty-state' }, [
        h('h2', { class: 'empty-state__title' }, ['Sin productos a reordenar']),
        h('p', { class: 'empty-state__hint' }, [
          'Todos los productos tienen stock por encima del punto de reorden.',
        ]),
      ]),
    ]);
  } else {
    const rows = items.map((s) => {
      const productId = s.product_id ?? s.id;
      const suggested = Number(s.suggested_qty) || 0;
      return h('tr', {}, [
        h('td', { style: { fontFamily: 'var(--font-mono)' } }, [s.sku || '—']),
        h('td', {}, [s.name || '—']),
        h('td', {}, [s.category || '—']),
        h('td', { class: 'num' }, [
          formatNumber(s.qty_available, 4),
          s.base_unit ? ` ${s.base_unit}` : '',
        ]),
        h('td', { class: 'num' }, [formatNumber(s.punto_reorden, 4)]),
        h('td', { class: 'num' }, [
          h(
            'span',
            {
              class: 'badge badge--warning',
              style: { fontFamily: 'var(--font-mono)' },
            },
            [`+${formatNumber(suggested, 4)}`],
          ),
        ]),
        h('td', {}, [
          h('div', { class: 'table-actions' }, [
            h(
              'a',
              {
                class: 'btn btn--primary btn--sm',
                href: '#/purchases/new',
              },
              ['Comprar'],
            ),
            h(
              'a',
              {
                class: 'btn btn--ghost btn--sm',
                href: `#/stock/${productId}/kardex`,
              },
              ['Kardex'],
            ),
          ]),
        ]),
      ]);
    });

    const table = h('div', { class: 'table-wrapper' }, [
      h('table', { class: 'table' }, [
        h('thead', {}, [
          h('tr', {}, [
            h('th', {}, ['SKU']),
            h('th', {}, ['Producto']),
            h('th', {}, ['Categoría']),
            h('th', { class: 'num' }, ['Stock actual']),
            h('th', { class: 'num' }, ['Punto reorden']),
            h('th', { class: 'num' }, ['Sugerido comprar']),
            h('th', {}, ['Acciones']),
          ]),
        ]),
        h('tbody', {}, rows),
      ]),
    ]);

    content = h('div', {}, [table, renderPagination(meta, opts.onPageChange)]);
  }

  mount.appendChild(
    h('div', { class: 'page' }, [header, filtersForm, content]),
  );
};

const renderPagination = (meta, onPageChange) => {
  const page = Number(meta.page) || 1;
  const limit = Number(meta.limit) || 20;
  const total = Number(meta.total) || 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const label = total === 1 ? 'producto' : 'productos';
  if (totalPages <= 1) {
    return h(
      'p',
      { class: 'form-hint', style: { marginTop: '1rem', textAlign: 'center' } },
      [`${total} ${label}`],
    );
  }
  return h(
    'div',
    {
      style: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '0.5rem',
        marginTop: '1rem',
      },
    },
    [
      h(
        'button',
        {
          class: 'btn btn--ghost btn--sm',
          type: 'button',
          disabled: page <= 1,
          onClick: () => onPageChange?.(page - 1),
        },
        ['← Anterior'],
      ),
      h('span', { class: 'form-hint' }, [
        `Página ${page} de ${totalPages} · ${total} ${label}`,
      ]),
      h(
        'button',
        {
          class: 'btn btn--ghost btn--sm',
          type: 'button',
          disabled: page >= totalPages,
          onClick: () => onPageChange?.(page + 1),
        },
        ['Siguiente →'],
      ),
    ],
  );
};

export default renderReorder;
