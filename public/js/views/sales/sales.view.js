/**
 * @file /public/js/views/sales/sales.view.js
 * @description Vista de listado de ventas. Solo renderiza.
 * Filtros: customer_id, fecha_desde, fecha_hasta.
 */

import { h, clear } from '../../utils/dom.js';
import { formatCurrency, formatDate } from '../../utils/format.js';
import { createIcon } from '../../utils/icons.js';

/**
 * @param {HTMLElement} mount
 * @param {{
 *   items?: Array,
 *   meta?: { page?: number, limit?: number, total?: number },
 *   customers?: Array<{ id: number, name: string }>,
 *   query?: { customer_id?: string, fecha_desde?: string, fecha_hasta?: string, page?: number },
 *   onFilter?: (filters: { customer_id: string, fecha_desde: string, fecha_hasta: string }) => void,
 *   onPageChange?: (page: number) => void,
 *   error?: unknown
 * }} [opts]
 */
export const renderSalesList = (mount, opts = {}) => {
  clear(mount);
  const items = Array.isArray(opts.items) ? opts.items : [];
  const meta = opts.meta ?? {};
  const query = opts.query ?? {};
  const customers = Array.isArray(opts.customers) ? opts.customers : [];

  const customerName = (id) => {
    if (!id) return '—';
    const c = customers.find((x) => Number(x.id) === Number(id));
    return c ? c.name : `Cliente #${id}`;
  };

  // ============ Filtros ============
  const customerSelect = h('select', {
    class: 'form-select',
    id: 'sales-filter-customer',
  });
  customerSelect.appendChild(
    h('option', { value: '' }, ['— Todos los clientes —']),
  );
  for (const c of customers) {
    const isSelected = String(query.customer_id) === String(c.id);
    const opt = h('option', { value: String(c.id) }, [c.name]);
    if (isSelected) opt.setAttribute('selected', '');
    customerSelect.appendChild(opt);
  }

  const filterDesde = h('input', {
    class: 'form-input',
    type: 'date',
    id: 'sales-filter-desde',
    value: query.fecha_desde || '',
  });
  const filterHasta = h('input', {
    class: 'form-input',
    type: 'date',
    id: 'sales-filter-hasta',
    value: query.fecha_hasta || '',
  });

  const filtersForm = h(
    'form',
    {
      class: 'card',
      onSubmit: (e) => {
        e.preventDefault();
        opts.onFilter?.({
          customer_id: customerSelect.value,
          fecha_desde: filterDesde.value,
          fecha_hasta: filterHasta.value,
        });
      },
    },
    [
      h('div', { class: 'form-field' }, [
        h('label', { class: 'form-label', for: 'sales-filter-customer' }, [
          'Cliente',
        ]),
        customerSelect,
      ]),
      h(
        'div',
        { class: 'form-row form-row--2', style: { marginTop: '0.75rem' } },
        [
          h('div', { class: 'form-field' }, [
            h('label', { class: 'form-label', for: 'sales-filter-desde' }, [
              'Desde',
            ]),
            filterDesde,
          ]),
          h('div', { class: 'form-field' }, [
            h('label', { class: 'form-label', for: 'sales-filter-hasta' }, [
              'Hasta',
            ]),
            filterHasta,
          ]),
        ],
      ),
      h('div', { class: 'page-actions', style: { marginTop: '0.75rem' } }, [
        h('button', { class: 'btn btn--primary', type: 'submit' }, ['Buscar']),
        h(
          'button',
          {
            class: 'btn btn--ghost',
            type: 'button',
            onClick: () => {
              customerSelect.value = '';
              filterDesde.value = '';
              filterHasta.value = '';
              opts.onFilter?.({
                customer_id: '',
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
    h('h1', { class: 'page-title' }, ['Ventas']),
    h('div', { class: 'page-actions' }, [
      h('a', { class: 'btn btn--primary', href: '#/sales/new' }, [
        '+ Nueva venta',
      ]),
    ]),
  ]);

  // ============ Tabla o empty ============
  let content;
  const hasFilters = Boolean(
    query.customer_id || query.fecha_desde || query.fecha_hasta,
  );

  if (opts.error && items.length === 0) {
    content = h('div', { class: 'card' }, [
      h('div', { class: 'empty-state' }, [
        h('h2', { class: 'empty-state__title' }, ['Error al cargar']),
        h('p', { class: 'empty-state__hint' }, [
          'No se pudo obtener la lista de ventas. Recarga la página.',
        ]),
      ]),
    ]);
  } else if (items.length === 0) {
    content = h('div', { class: 'card' }, [
      h('div', { class: 'empty-state' }, [
        h('h2', { class: 'empty-state__title' }, ['Sin ventas']),
        h('p', { class: 'empty-state__hint' }, [
          hasFilters
            ? 'No hay ventas que coincidan con los filtros.'
            : 'Aún no hay ventas registradas. Crea la primera con "+ Nueva venta".',
        ]),
      ]),
    ]);
  } else {
    const rows = items.map((s) => {
      const cur = s.currency_code || 'VES';
      const margenVal = Number(s.margen) || 0;
      const margenBadge = margenVal < 0 ? 'badge--danger' : 'badge--success';
      return h('tr', {}, [
        h('td', { style: { fontFamily: 'var(--font-mono)' } }, [`#${s.id}`]),
        h('td', {}, [formatDate(s.created_at)]),
        h('td', {}, [customerName(s.customer_id)]),
        h('td', { class: 'num' }, [formatCurrency(s.total, cur)]),
        h('td', { class: 'num' }, [
          h('span', { class: `badge ${margenBadge}` }, [
            formatCurrency(margenVal, cur),
          ]),
        ]),
        h('td', {}, [
          h(
            'a',
            {
              class: 'btn btn--ghost btn--sm',
              href: `#/sales/${s.id}`,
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
            h('th', {}, ['N°']),
            h('th', {}, ['Fecha']),
            h('th', {}, ['Cliente']),
            h('th', { class: 'num' }, ['Total']),
            h('th', { class: 'num' }, ['Margen']),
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
  const label = total === 1 ? 'venta' : 'ventas';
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

export default renderSalesList;
