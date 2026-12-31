/**
 * @file /public/js/views/purchases/purchases.view.js
 * @description Vista de listado de compras. Solo renderiza.
 * Filtros: supplier_rif, invoice_number, fecha_desde, fecha_hasta.
 */

import { h, clear } from '../../utils/dom.js';
import { formatCurrency, formatDate } from '../../utils/format.js';
import { createIcon } from '../../utils/icons.js';

/**
 * @param {HTMLElement} mount
 * @param {{
 *   items?: Array,
 *   meta?: { page?: number, limit?: number, total?: number },
 *   query?: { supplier_rif?: string, invoice_number?: string, fecha_desde?: string, fecha_hasta?: string, page?: number },
 *   onFilter?: (filters: { supplier_rif: string, invoice_number: string, fecha_desde: string, fecha_hasta: string }) => void,
 *   onPageChange?: (page: number) => void,
 *   error?: unknown,
 * }} [opts]
 */
export const renderPurchasesList = (mount, opts = {}) => {
  clear(mount);
  const items = Array.isArray(opts.items) ? opts.items : [];
  const meta = opts.meta ?? {};
  const query = opts.query ?? {};

  // ============ Filtros ============
  const filterRif = h('input', {
    class: 'form-input',
    type: 'text',
    id: 'pf-filter-rif',
    placeholder: 'J-12345678-9',
    value: query.supplier_rif || '',
    autocomplete: 'off',
  });
  const filterInvoice = h('input', {
    class: 'form-input',
    type: 'text',
    id: 'pf-filter-invoice',
    placeholder: 'F-001',
    value: query.invoice_number || '',
    autocomplete: 'off',
  });
  const filterDesde = h('input', {
    class: 'form-input',
    type: 'date',
    id: 'pf-filter-desde',
    value: query.fecha_desde || '',
  });
  const filterHasta = h('input', {
    class: 'form-input',
    type: 'date',
    id: 'pf-filter-hasta',
    value: query.fecha_hasta || '',
  });

  const filtersForm = h(
    'form',
    {
      class: 'card',
      onSubmit: (e) => {
        e.preventDefault();
        opts.onFilter?.({
          supplier_rif: filterRif.value.trim().toUpperCase(),
          invoice_number: filterInvoice.value.trim(),
          fecha_desde: filterDesde.value,
          fecha_hasta: filterHasta.value,
        });
      },
    },
    [
      h('div', { class: 'form-row form-row--2' }, [
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label', for: 'pf-filter-rif' }, [
            'RIF proveedor',
          ]),
          filterRif,
        ]),
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label', for: 'pf-filter-invoice' }, [
            'N° Factura',
          ]),
          filterInvoice,
        ]),
      ]),
      h('div', { class: 'form-row form-row--2' }, [
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label', for: 'pf-filter-desde' }, [
            'Desde',
          ]),
          filterDesde,
        ]),
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label', for: 'pf-filter-hasta' }, [
            'Hasta',
          ]),
          filterHasta,
        ]),
      ]),
      h('div', { class: 'page-actions', style: { marginTop: '0.75rem' } }, [
        h('button', { class: 'btn btn--primary', type: 'submit' }, ['Buscar']),
        h(
          'button',
          {
            class: 'btn btn--ghost',
            type: 'button',
            onClick: () => {
              filterRif.value = '';
              filterInvoice.value = '';
              filterDesde.value = '';
              filterHasta.value = '';
              opts.onFilter?.({
                supplier_rif: '',
                invoice_number: '',
                fecha_desde: '',
                fecha_hasta: '',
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
    h('h1', { class: 'page-title' }, ['Compras']),
    h('div', { class: 'page-actions' }, [
      h('a', { class: 'btn btn--primary', href: '#/purchases/new' }, [
        '+ Nueva compra',
      ]),
    ]),
  ]);

  // ============ Tabla o empty ============
  let content;
  const hasFilters = Boolean(
    query.supplier_rif ||
    query.invoice_number ||
    query.fecha_desde ||
    query.fecha_hasta,
  );

  if (opts.error && items.length === 0) {
    content = h('div', { class: 'card' }, [
      h('div', { class: 'empty-state' }, [
        h('h2', { class: 'empty-state__title' }, ['Error al cargar']),
        h('p', { class: 'empty-state__hint' }, [
          'No se pudo obtener la lista de compras. Recarga la página.',
        ]),
      ]),
    ]);
  } else if (items.length === 0) {
    content = h('div', { class: 'card' }, [
      h('div', { class: 'empty-state' }, [
        h('h2', { class: 'empty-state__title' }, ['Sin compras']),
        h('p', { class: 'empty-state__hint' }, [
          hasFilters
            ? 'No hay compras que coincidan con los filtros.'
            : 'Aún no hay compras registradas. Crea la primera con "+ Nueva compra".',
        ]),
      ]),
    ]);
  } else {
    const rows = items.map((it) => {
      const cur = it.currency_code || 'VES';
      const statusBadge =
        it.status === 'confirmed'
          ? h('span', { class: 'badge badge--success' }, ['Confirmada'])
          : h('span', { class: 'badge badge--neutral' }, [it.status || '—']);
      return h('tr', {}, [
        h('td', { style: { fontFamily: 'var(--font-mono)' } }, [
          it.invoice_number || '—',
        ]),
        h('td', {}, [formatDate(it.issue_date || it.created_at)]),
        h('td', {}, [it.supplier_legal_name || '—']),
        h('td', { style: { fontFamily: 'var(--font-mono)' } }, [
          it.supplier_rif || '—',
        ]),
        h('td', { class: 'num' }, [formatCurrency(it.total, cur)]),
        h('td', {}, [statusBadge]),
        h('td', {}, [
          h(
            'a',
            {
              class: 'btn btn--ghost btn--sm',
              href: `#/purchases/${it.id}`,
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
            h('th', {}, ['N° Factura']),
            h('th', {}, ['Fecha']),
            h('th', {}, ['Proveedor']),
            h('th', {}, ['RIF']),
            h('th', { class: 'num' }, ['Total']),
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
  const label = total === 1 ? 'compra' : 'compras';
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

export default renderPurchasesList;
