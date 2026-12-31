/**
 * @file /public/js/views/audit/audit.view.js
 * @description Vista de listado de auditoría. Solo renderiza.
 */

import { h, clear } from '../../utils/dom.js';
import { formatDateTime } from '../../utils/format.js';
import { createIcon } from '../../utils/icons.js';

const ENTITY_TYPES = [
  'user',
  'product',
  'product_presentation',
  'supplier',
  'customer',
  'purchase',
  'sale',
];

const ACTIONS = [
  'auth.login',
  'auth.logout',
  'auth.forgot',
  'auth.reset',
  'auth.change_password',
  'product.create',
  'product.update',
  'product.delete',
  'product.lock',
  'purchase.create',
  'sale.create',
  'supplier.create',
  'supplier.update',
  'supplier.delete',
  'customer.create',
  'customer.update',
  'customer.delete',
  'presentation.create',
  'presentation.update',
  'presentation.delete',
];

const getActionBadge = (action) => {
  const a = String(action || '').toLowerCase();
  if (a.includes('create') || a.includes('login')) return 'badge--success';
  if (a.includes('delete')) return 'badge--danger';
  if (a.includes('lock')) return 'badge--warning';
  if (
    a.includes('update') ||
    a.includes('change') ||
    a.includes('reset') ||
    a.includes('forgot')
  )
    return 'badge--info';
  return 'badge--neutral';
};

export const renderAuditList = (mount, opts = {}) => {
  clear(mount);
  const items = Array.isArray(opts.items) ? opts.items : [];
  const meta = opts.meta ?? {};
  const query = opts.query ?? {};

  // Datalists para autocompletar
  const entityTypesDatalist = h(
    'datalist',
    { id: 'audit-entity-types' },
    ENTITY_TYPES.map((t) => h('option', { value: t })),
  );
  const actionsDatalist = h(
    'datalist',
    { id: 'audit-actions' },
    ACTIONS.map((a) => h('option', { value: a })),
  );

  // Filtros
  const filterEntityType = h('input', {
    class: 'form-input',
    type: 'text',
    id: 'audit-filter-entity-type',
    placeholder: 'Ej: product, purchase, sale',
    value: query.entity_type || '',
    list: 'audit-entity-types',
  });
  const filterAction = h('input', {
    class: 'form-input',
    type: 'text',
    id: 'audit-filter-action',
    placeholder: 'Ej: purchase.create',
    value: query.action || '',
    list: 'audit-actions',
  });
  const filterEntityId = h('input', {
    class: 'form-input',
    type: 'number',
    id: 'audit-filter-entity-id',
    placeholder: 'Ej: 123',
    value: query.entity_id || '',
    min: '1',
  });
  const filterUserId = h('input', {
    class: 'form-input',
    type: 'number',
    id: 'audit-filter-user-id',
    placeholder: 'Ej: 1',
    value: query.user_id || '',
    min: '1',
  });
  const filterDesde = h('input', {
    class: 'form-input',
    type: 'date',
    id: 'audit-filter-desde',
    value: query.fecha_desde || '',
  });
  const filterHasta = h('input', {
    class: 'form-input',
    type: 'date',
    id: 'audit-filter-hasta',
    value: query.fecha_hasta || '',
  });

  const filtersForm = h(
    'form',
    {
      class: 'card',
      onSubmit: (e) => {
        e.preventDefault();
        opts.onFilter?.({
          entity_type: filterEntityType.value.trim(),
          action: filterAction.value.trim(),
          entity_id: filterEntityId.value.trim(),
          user_id: filterUserId.value.trim(),
          fecha_desde: filterDesde.value,
          fecha_hasta: filterHasta.value,
        });
      },
    },
    [
      entityTypesDatalist,
      actionsDatalist,
      h('div', { class: 'form-row form-row--2' }, [
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label', for: 'audit-filter-entity-type' }, [
            'Tipo de entidad',
          ]),
          filterEntityType,
        ]),
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label', for: 'audit-filter-action' }, [
            'Acción',
          ]),
          filterAction,
        ]),
      ]),
      h(
        'div',
        { class: 'form-row form-row--2', style: { marginTop: '0.75rem' } },
        [
          h('div', { class: 'form-field' }, [
            h('label', { class: 'form-label', for: 'audit-filter-entity-id' }, [
              'ID entidad',
            ]),
            filterEntityId,
          ]),
          h('div', { class: 'form-field' }, [
            h('label', { class: 'form-label', for: 'audit-filter-user-id' }, [
              'ID usuario',
            ]),
            filterUserId,
          ]),
        ],
      ),
      h(
        'div',
        { class: 'form-row form-row--2', style: { marginTop: '0.75rem' } },
        [
          h('div', { class: 'form-field' }, [
            h('label', { class: 'form-label', for: 'audit-filter-desde' }, [
              'Desde',
            ]),
            filterDesde,
          ]),
          h('div', { class: 'form-field' }, [
            h('label', { class: 'form-label', for: 'audit-filter-hasta' }, [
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
              filterEntityType.value = '';
              filterAction.value = '';
              filterEntityId.value = '';
              filterUserId.value = '';
              filterDesde.value = '';
              filterHasta.value = '';
              opts.onFilter?.({
                entity_type: '',
                action: '',
                entity_id: '',
                user_id: '',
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

  // Header
  const header = h('div', { class: 'page-header' }, [
    h('h1', { class: 'page-title' }, ['Auditoría']),
  ]);

  // Tabla o empty
  let content;
  const hasFilters = Boolean(
    query.entity_type ||
    query.action ||
    query.entity_id ||
    query.user_id ||
    query.fecha_desde ||
    query.fecha_hasta,
  );

  if (opts.error && items.length === 0) {
    content = h('div', { class: 'card' }, [
      h('div', { class: 'empty-state' }, [
        h('h2', { class: 'empty-state__title' }, ['Error al cargar']),
        h('p', { class: 'empty-state__hint' }, [
          'No se pudo obtener el listado de auditoría. Recarga la página.',
        ]),
      ]),
    ]);
  } else if (items.length === 0) {
    content = h('div', { class: 'card' }, [
      h('div', { class: 'empty-state' }, [
        h('h2', { class: 'empty-state__title' }, ['Sin registros']),
        h('p', { class: 'empty-state__hint' }, [
          hasFilters
            ? 'No hay registros que coincidan con los filtros.'
            : 'Aún no hay actividad registrada en el sistema.',
        ]),
      ]),
    ]);
  } else {
    const rows = items.map((a) => {
      const badgeClass = getActionBadge(a.action);
      const userName =
        a.user?.nombre || a.user?.email || `User #${a.user_id ?? '?'}`;
      return h('tr', {}, [
        h('td', { style: { fontFamily: 'var(--font-mono)' } }, [`#${a.id}`]),
        h('td', { style: { fontSize: '0.875rem' } }, [
          formatDateTime(a.created_at),
        ]),
        h('td', {}, [userName]),
        h('td', {}, [
          h('span', { class: `badge ${badgeClass}` }, [a.action || '?']),
        ]),
        h(
          'td',
          { style: { fontFamily: 'var(--font-mono)', fontSize: '0.75rem' } },
          [`${a.entity_type || '?'} #${a.entity_id ?? '?'}`],
        ),
        h(
          'td',
          { style: { fontFamily: 'var(--font-mono)', fontSize: '0.75rem' } },
          [a.ip_address || '—'],
        ),
        h('td', {}, [
          h(
            'a',
            {
              class: 'btn btn--ghost btn--sm',
              href: `#/audit/${a.id}`,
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
            h('th', {}, ['ID']),
            h('th', {}, ['Fecha']),
            h('th', {}, ['Usuario']),
            h('th', {}, ['Acción']),
            h('th', {}, ['Entidad']),
            h('th', {}, ['IP']),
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
  const label = total === 1 ? 'registro' : 'registros';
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

export default renderAuditList;
