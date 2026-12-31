/**
 * @file /public/js/views/stock/stock.view.js
 * @description Vista de listado de stock derivado. Solo renderiza.
 * Filtros: search, category, includeZero, includeInactive.
 */

import { h, clear } from '../../utils/dom.js';
import { formatNumber } from '../../utils/format.js';

/**
 * @param {HTMLElement} mount
 * @param {{
 *   items?: Array,
 *   meta?: { page?: number, limit?: number, total?: number },
 *   query?: { search?: string, category?: string, includeZero?: boolean, includeInactive?: boolean, page?: number },
 *   onFilter?: (filters: { search: string, category: string, includeZero: boolean, includeInactive: boolean }) => void,
 *   onPageChange?: (page: number) => void,
 *   error?: unknown
 * }} [opts]
 */
export const renderStockList = (mount, opts = {}) => {
  clear(mount);
  const items = Array.isArray(opts.items) ? opts.items : [];
  const meta = opts.meta ?? {};
  const query = opts.query ?? {};

  // ============ Filtros ============
  const searchInput = h('input', {
    class: 'form-input',
    type: 'search',
    id: 'stock-filter-search',
    placeholder: 'Buscar por SKU, nombre, categoría...',
    value: query.search || '',
  });
  const categoryInput = h('input', {
    class: 'form-input',
    type: 'text',
    id: 'stock-filter-category',
    placeholder: 'Categoría',
    value: query.category || '',
  });

  const includeZeroCheckbox = h('input', {
    type: 'checkbox',
    id: 'stock-filter-include-zero',
  });
  if (query.includeZero) includeZeroCheckbox.setAttribute('checked', '');

  const includeInactiveCheckbox = h('input', {
    type: 'checkbox',
    id: 'stock-filter-include-inactive',
  });
  if (query.includeInactive)
    includeInactiveCheckbox.setAttribute('checked', '');

  const filtersForm = h(
    'form',
    {
      class: 'card',
      onSubmit: (e) => {
        e.preventDefault();
        opts.onFilter?.({
          search: searchInput.value.trim(),
          category: categoryInput.value.trim(),
          includeZero: includeZeroCheckbox.checked,
          includeInactive: includeInactiveCheckbox.checked,
        });
      },
    },
    [
      h('div', { class: 'form-row form-row--2' }, [
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label', for: 'stock-filter-search' }, [
            'Buscar',
          ]),
          searchInput,
        ]),
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label', for: 'stock-filter-category' }, [
            'Categoría',
          ]),
          categoryInput,
        ]),
      ]),
      h(
        'div',
        {
          style: {
            display: 'flex',
            flexWrap: 'wrap',
            gap: '1rem',
            marginTop: '0.75rem',
          },
        },
        [
          h(
            'label',
            {
              style: {
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.875rem',
                cursor: 'pointer',
              },
            },
            [includeZeroCheckbox, 'Incluir productos con stock 0'],
          ),
          h(
            'label',
            {
              style: {
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.875rem',
                cursor: 'pointer',
              },
            },
            [includeInactiveCheckbox, 'Incluir productos inactivos'],
          ),
        ],
      ),
      h('div', { class: 'page-actions', style: { marginTop: '0.75rem' } }, [
        h('button', { class: 'btn btn--primary', type: 'submit' }, [
          'Aplicar filtros',
        ]),
        h(
          'button',
          {
            class: 'btn btn--ghost',
            type: 'button',
            onClick: () => {
              searchInput.value = '';
              categoryInput.value = '';
              includeZeroCheckbox.checked = false;
              includeInactiveCheckbox.checked = false;
              opts.onFilter?.({
                search: '',
                category: '',
                includeZero: false,
                includeInactive: false,
              });
            },
          },
          ['Limpiar'],
        ),
      ]),
    ],
  );

  // ============ Header ============
  const header = h('div', { class: 'page-header' }, [
    h('h1', { class: 'page-title' }, ['Stock']),
    h('div', { class: 'page-actions' }, [
      h('a', { class: 'btn btn--ghost', href: '#/stock/reorder' }, [
        'Ver reorden',
      ]),
    ]),
  ]);

  // ============ Tabla / empty ============
  const hasFilters = Boolean(
    query.search ||
    query.category ||
    query.includeZero ||
    query.includeInactive,
  );

  let content;
  if (opts.error && items.length === 0) {
    content = h('div', { class: 'card' }, [
      h('div', { class: 'empty-state' }, [
        h('h2', { class: 'empty-state__title' }, ['Error al cargar']),
        h('p', { class: 'empty-state__hint' }, [
          'No se pudo obtener el stock. Recarga la página.',
        ]),
      ]),
    ]);
  } else if (items.length === 0) {
    content = h('div', { class: 'card' }, [
      h('div', { class: 'empty-state' }, [
        h('h2', { class: 'empty-state__title' }, ['Sin resultados']),
        h('p', { class: 'empty-state__hint' }, [
          hasFilters
            ? 'No hay productos que coincidan con los filtros.'
            : 'Aún no hay productos con stock. Registra una compra primero.',
        ]),
      ]),
    ]);
  } else {
    const rows = items.map((s) => {
      const status = s.stock_status || 'ok';
      const statusBadgeClass =
        status === 'ok'
          ? 'badge--success'
          : status === 'zero'
            ? 'badge--danger'
            : 'badge--warning';
      const statusLabel =
        status === 'ok'
          ? 'OK'
          : status === 'zero'
            ? 'Sin stock'
            : status === 'low'
              ? 'Bajo mínimo'
              : status === 'reorder'
                ? 'Reordenar'
                : status;

      const productId = s.product_id ?? s.id;

      return h('tr', {}, [
        h('td', { style: { fontFamily: 'var(--font-mono)' } }, [s.sku || '—']),
        h('td', {}, [s.name || '—']),
        h('td', {}, [s.category || '—']),
        h('td', { class: 'num' }, [
          formatNumber(s.qty_available, 4),
          s.base_unit ? ` ${s.base_unit}` : '',
        ]),
        h('td', { class: 'num' }, [formatNumber(s.stock_minimo, 4)]),
        h('td', { class: 'num' }, [formatNumber(s.punto_reorden, 4)]),
        h('td', {}, [
          h('span', { class: `badge ${statusBadgeClass}` }, [statusLabel]),
        ]),
        h('td', {}, [
          h(
            'a',
            {
              class: 'btn btn--ghost btn--sm',
              href: `#/stock/${productId}/kardex`,
            },
            ['Kardex'],
          ),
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
            h('th', { class: 'num' }, ['Stock']),
            h('th', { class: 'num' }, ['Mín']),
            h('th', { class: 'num' }, ['Reorden']),
            h('th', {}, ['Estado']),
            h('th', {}, ['']),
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

export default renderStockList;
