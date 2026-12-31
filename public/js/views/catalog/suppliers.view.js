/**
 * @file /public/js/views/catalog/suppliers.view.js
 * @description Vista de listado de proveedores. Solo renderiza.
 */

import { h, clear } from '../../utils/dom.js';
import { createIcon } from '../../utils/icons.js';

/**
 * @param {HTMLElement} mount
 * @param {{
 *   items?: Array,
 *   meta?: { page?: number, limit?: number, total?: number },
 *   query?: { includeInactive?: boolean, page?: number },
 *   onPageChange?: (page: number) => void,
 *   onToggleInactive?: () => void,
 *   error?: unknown
 * }} [opts]
 */
export const renderSuppliersList = (mount, opts = {}) => {
  clear(mount);
  const items = Array.isArray(opts.items) ? opts.items : [];
  const meta = opts.meta ?? {};
  const query = opts.query ?? {};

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
    h('h1', { class: 'page-title' }, ['Proveedores']),
    h('div', { class: 'page-actions' }, [
      toggleInactiveBtn,
      h('a', { class: 'btn btn--primary', href: '#/suppliers/new' }, [
        '+ Nuevo proveedor',
      ]),
    ]),
  ]);

  let content;
  if (opts.error && items.length === 0) {
    content = h('div', { class: 'card' }, [
      h('div', { class: 'empty-state' }, [
        h('h2', { class: 'empty-state__title' }, ['Error al cargar']),
        h('p', { class: 'empty-state__hint' }, [
          'Recarga la página o inténtalo más tarde.',
        ]),
      ]),
    ]);
  } else if (items.length === 0) {
    content = h('div', { class: 'card' }, [
      h('div', { class: 'empty-state' }, [
        h('h2', { class: 'empty-state__title' }, ['Sin proveedores']),
        h('p', { class: 'empty-state__hint' }, [
          'Aún no hay proveedores registrados. Crea el primero con "+ Nuevo proveedor".',
        ]),
      ]),
    ]);
  } else {
    const rows = items.map((s) =>
      h('tr', {}, [
        h('td', {}, [h('a', { href: `#/suppliers/${s.id}` }, [s.legal_name])]),
        h('td', { style: { fontFamily: 'var(--font-mono)' } }, [s.rif]),
        h('td', {}, [s.email || '—']),
        h('td', {}, [s.phone || '—']),
        h('td', {}, [s.contact_name || '—']),
        h('td', {}, [
          s.active
            ? h('span', { class: 'badge badge--success' }, ['Activo'])
            : h('span', { class: 'badge badge--neutral' }, ['Inactivo']),
        ]),
        h('td', {}, [
          h(
            'a',
            {
              class: 'btn btn--ghost btn--sm',
              href: `#/suppliers/${s.id}`,
              'aria-label': 'Ver detalle',
              title: 'Ver detalle',
            },
            [createIcon('eye', { size: 16 })],
          ),
        ]),
      ]),
    );

    const table = h('div', { class: 'table-wrapper' }, [
      h('table', { class: 'table' }, [
        h('thead', {}, [
          h('tr', {}, [
            h('th', {}, ['Razón social']),
            h('th', {}, ['RIF']),
            h('th', {}, ['Email']),
            h('th', {}, ['Teléfono']),
            h('th', {}, ['Contacto']),
            h('th', {}, ['Estado']),
            h('th', {}, ['']),
          ]),
        ]),
        h('tbody', {}, rows),
      ]),
    ]);

    content = h('div', {}, [table, renderPagination(meta, opts.onPageChange)]);
  }

  mount.appendChild(h('div', { class: 'page' }, [header, content]));
};

const renderPagination = (meta, onPageChange) => {
  const page = Number(meta.page) || 1;
  const limit = Number(meta.limit) || 20;
  const total = Number(meta.total) || 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const label = total === 1 ? 'proveedor' : 'proveedores';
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

export default renderSuppliersList;
