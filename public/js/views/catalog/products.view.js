/**
 * @file /public/js/views/catalog/products.view.js
 * @description Vista de listado de productos. Solo renderiza.
 * Search form + toggle inactive + tabla + paginación.
 */

import { h, clear } from '../../utils/dom.js';
import { formatNumber } from '../../utils/format.js';
import { createIcon } from '../../utils/icons.js';

/**
 * @param {HTMLElement} mount
 * @param {{
 *   items?: Array,
 *   meta?: { page?: number, limit?: number, total?: number },
 *   query?: { includeInactive?: boolean, search?: string, page?: number },
 *   onSearch?: (search: string) => void,
 *   onPageChange?: (page: number) => void,
 *   onToggleInactive?: () => void,
 *   error?: unknown
 * }} [opts]
 */
export const renderProductsList = (mount, opts = {}) => {
  clear(mount);
  const items = Array.isArray(opts.items) ? opts.items : [];
  const meta = opts.meta ?? {};
  const query = opts.query ?? {};

  // --- Header con acciones ---
  const searchInput = h('input', {
    class: 'form-input',
    type: 'search',
    name: 'search',
    placeholder: 'Buscar por SKU, nombre, categoría...',
    value: query.search || '',
    'aria-label': 'Buscar productos',
  });

  const searchForm = h(
    'form',
    {
      class: 'form-row',
      style: {
        gridTemplateColumns: '1fr auto',
        gap: '0.5rem',
        marginBottom: '1rem',
      },
      onSubmit: (e) => {
        e.preventDefault();
        opts.onSearch?.(searchInput.value.trim());
      },
    },
    [
      searchInput,
      h('button', { class: 'btn btn--ghost', type: 'submit' }, ['Buscar']),
    ],
  );

  const toggleInactiveBtn = h(
    'button',
    {
      class: `btn btn--sm ${query.includeInactive ? 'btn--accent' : 'btn--ghost'}`,
      type: 'button',
      onClick: () => opts.onToggleInactive?.(),
    },
    [query.includeInactive ? '✓ Mostrando inactivos' : 'Mostrar inactivos'],
  );

  const header = h('div', { class: 'page-header' }, [
    h('h1', { class: 'page-title' }, ['Productos']),
    h('div', { class: 'page-actions' }, [
      toggleInactiveBtn,
      h('a', { class: 'btn btn--primary', href: '#/products/new' }, [
        '+ Nuevo producto',
      ]),
    ]),
  ]);

  // --- Tabla o empty state ---
  let content;
  if (opts.error && items.length === 0) {
    content = h('div', { class: 'card' }, [
      h('div', { class: 'empty-state' }, [
        h('h2', { class: 'empty-state__title' }, ['Error al cargar']),
        h('p', { class: 'empty-state__hint' }, [
          'No se pudo obtener la lista. Recarga la página o inténtalo más tarde.',
        ]),
      ]),
    ]);
  } else if (items.length === 0) {
    content = h('div', { class: 'card' }, [
      h('div', { class: 'empty-state' }, [
        h('h2', { class: 'empty-state__title' }, ['Sin productos']),
        h('p', { class: 'empty-state__hint' }, [
          query.search
            ? 'No hay productos que coincidan con la búsqueda.'
            : 'Aún no hay productos registrados. Crea el primero con "+ Nuevo producto".',
        ]),
      ]),
    ]);
  } else {
    const rows = items.map((p) => {
      const badge = p.active
        ? h('span', { class: 'badge badge--success' }, ['Activo'])
        : h('span', { class: 'badge badge--neutral' }, ['Inactivo']);
      return h('tr', {}, [
        h('td', { style: { fontFamily: 'var(--font-mono)' } }, [p.sku]),
        h('td', {}, [h('a', { href: `#/products/${p.id}` }, [p.name])]),
        h('td', {}, [p.category || '—']),
        h('td', {}, [p.base_unit]),
        h('td', { class: 'num' }, [formatNumber(p.stock_minimo, 2)]),
        h('td', { class: 'num' }, [formatNumber(p.punto_reorden, 2)]),
        h('td', {}, [badge]),
        h('td', {}, [
          h(
            'a',
            {
              class: 'btn btn--ghost btn--sm',
              href: `#/products/${p.id}`,
              'aria-label': 'Ver detalle',
              title: 'Ver detalle',
            },
            [createIcon('eye', { size: 16 })],
          ),
        ]),
      ]);
    });

    const table = h('div', { class: 'table-wrapper' }, [
      h('table', { class: 'table' }, [
        h('thead', {}, [
          h('tr', {}, [
            h('th', {}, ['SKU']),
            h('th', {}, ['Nombre']),
            h('th', {}, ['Categoría']),
            h('th', {}, ['Unidad']),
            h('th', { class: 'num' }, ['Stock mín']),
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

  const wrapper = h('div', { class: 'page' }, [header, searchForm, content]);
  mount.appendChild(wrapper);
};

/**
 * Paginación (Prev / info / Next).
 */
const renderPagination = (meta, onPageChange) => {
  const page = Number(meta.page) || 1;
  const limit = Number(meta.limit) || 20;
  const total = Number(meta.total) || 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  if (totalPages <= 1) {
    return h(
      'p',
      { class: 'form-hint', style: { marginTop: '1rem', textAlign: 'center' } },
      [`${total} producto${total === 1 ? '' : 's'}`],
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
        `Página ${page} de ${totalPages} · ${total} producto${total === 1 ? '' : 's'}`,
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

export default renderProductsList;
