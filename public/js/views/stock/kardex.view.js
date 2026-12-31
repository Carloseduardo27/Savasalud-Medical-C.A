/**
 * @file /public/js/views/stock/kardex.view.js
 * @description Vista de kardex (movimientos de un producto). Solo renderiza.
 * Filtros: fecha_desde, fecha_hasta, tipo.
 */

import { h, clear } from '../../utils/dom.js';
import {
  formatCurrency,
  formatNumber,
  formatDateTime,
} from '../../utils/format.js';

const TIPOS = [
  { value: '', label: '— Todos los tipos —' },
  { value: 'compra', label: 'Compra' },
  { value: 'venta', label: 'Venta' },
  { value: 'merma', label: 'Merma' },
  { value: 'ajuste_positivo', label: 'Ajuste positivo' },
  { value: 'ajuste_negativo', label: 'Ajuste negativo' },
  { value: 'devolucion_cliente', label: 'Devolución cliente' },
  { value: 'devolucion_proveedor', label: 'Devolución proveedor' },
];

const TIPO_BADGE = {
  compra: 'badge--success',
  venta: 'badge--info',
  merma: 'badge--danger',
  ajuste_positivo: 'badge--success',
  ajuste_negativo: 'badge--warning',
  devolucion_cliente: 'badge--info',
  devolucion_proveedor: 'badge--warning',
};

// Movimientos que SUMAN stock (entradas)
const ENTRADAS = new Set(['compra', 'ajuste_positivo', 'devolucion_cliente']);

/**
 * @param {HTMLElement} mount
 * @param {{
 *   product?: object,
 *   movements?: Array,
 *   meta?: { page?: number, limit?: number, total?: number },
 *   query?: { fecha_desde?: string, fecha_hasta?: string, tipo?: string, page?: number },
 *   onFilter?: (filters: { fecha_desde: string, fecha_hasta: string, tipo: string }) => void,
 *   onPageChange?: (page: number) => void,
 *   onBack?: () => void
 * }} opts
 */
export const renderKardex = (mount, opts = {}) => {
  clear(mount);
  const product = opts.product;
  const movements = Array.isArray(opts.movements) ? opts.movements : [];
  const meta = opts.meta ?? {};
  const query = opts.query ?? {};

  // ============ Header ============
  const header = h('div', { class: 'page-header' }, [
    h('div', {}, [
      h('h1', { class: 'page-title' }, [
        product ? `Kardex · ${product.name || product.sku}` : 'Kardex',
      ]),
      product?.sku
        ? h(
            'p',
            { class: 'form-hint', style: { margin: '0.25rem 0 0 0' } },
            [
              `SKU: ${product.sku}`,
              product.base_unit ? ` · Unidad base: ${product.base_unit}` : null,
            ].filter(Boolean),
          )
        : null,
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

  // ============ Filtros ============
  const filterDesde = h('input', {
    class: 'form-input',
    type: 'date',
    id: 'kardex-filter-desde',
    value: query.fecha_desde || '',
  });
  const filterHasta = h('input', {
    class: 'form-input',
    type: 'date',
    id: 'kardex-filter-hasta',
    value: query.fecha_hasta || '',
  });
  const filterTipo = h(
    'select',
    { class: 'form-select', id: 'kardex-filter-tipo' },
    TIPOS.map((t) => {
      const opt = h('option', { value: t.value }, [t.label]);
      if (query.tipo === t.value) opt.setAttribute('selected', '');
      return opt;
    }),
  );

  const filtersForm = h(
    'form',
    {
      class: 'card',
      onSubmit: (e) => {
        e.preventDefault();
        opts.onFilter?.({
          fecha_desde: filterDesde.value,
          fecha_hasta: filterHasta.value,
          tipo: filterTipo.value,
        });
      },
    },
    [
      h('div', { class: 'form-row form-row--2' }, [
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label', for: 'kardex-filter-desde' }, [
            'Desde',
          ]),
          filterDesde,
        ]),
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label', for: 'kardex-filter-hasta' }, [
            'Hasta',
          ]),
          filterHasta,
        ]),
      ]),
      h('div', { class: 'form-field', style: { marginTop: '0.75rem' } }, [
        h('label', { class: 'form-label', for: 'kardex-filter-tipo' }, [
          'Tipo de movimiento',
        ]),
        filterTipo,
      ]),
      h('div', { class: 'page-actions', style: { marginTop: '0.75rem' } }, [
        h('button', { class: 'btn btn--primary', type: 'submit' }, ['Filtrar']),
        h(
          'button',
          {
            class: 'btn btn--ghost',
            type: 'button',
            onClick: () => {
              filterDesde.value = '';
              filterHasta.value = '';
              filterTipo.value = '';
              opts.onFilter?.({ fecha_desde: '', fecha_hasta: '', tipo: '' });
            },
          },
          ['Limpiar'],
        ),
      ]),
    ],
  );

  // ============ Tabla de movimientos ============
  let content;
  if (movements.length === 0) {
    content = h('div', { class: 'card' }, [
      h('div', { class: 'empty-state' }, [
        h('h2', { class: 'empty-state__title' }, ['Sin movimientos']),
        h('p', { class: 'empty-state__hint' }, [
          'Este producto no tiene movimientos que coincidan con los filtros.',
        ]),
      ]),
    ]);
  } else {
    const rows = movements.map((m) => renderMovementRow(m));

    const table = h('div', { class: 'table-wrapper' }, [
      h('table', { class: 'table' }, [
        h('thead', {}, [
          h('tr', {}, [
            h('th', {}, ['Fecha']),
            h('th', {}, ['Tipo']),
            h('th', { class: 'num' }, ['Cantidad']),
            h('th', { class: 'num' }, ['Costo unit.']),
            h('th', { class: 'num' }, ['Total']),
            h('th', {}, ['Referencia']),
            h('th', {}, ['Notas']),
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

const renderMovementRow = (m) => {
  const tipo = m.tipo || '?';
  const isEntrada = ENTRADAS.has(tipo);
  const sign = isEntrada ? '+' : '−';
  const color = isEntrada ? 'var(--color-success)' : 'var(--color-danger)';
  const badgeClass = TIPO_BADGE[tipo] || 'badge--neutral';

  // Referencia (compra #N, venta #M, etc.)
  let ref = '—';
  if (m.reference_type && m.reference_id) {
    ref = `${m.reference_type} #${m.reference_id}`;
  }

  return h('tr', {}, [
    h('td', { style: { fontSize: '0.875rem' } }, [
      formatDateTime(m.created_at),
    ]),
    h('td', {}, [h('span', { class: `badge ${badgeClass}` }, [tipo])]),
    h(
      'td',
      {
        class: 'num',
        style: { color, fontWeight: '600', fontFamily: 'var(--font-mono)' },
      },
      [`${sign}${formatNumber(m.qty_base, 4)}`],
    ),
    h('td', { class: 'num' }, [
      m.unit_cost != null ? formatCurrency(m.unit_cost) : '—',
    ]),
    h('td', { class: 'num' }, [
      m.total_cost != null ? formatCurrency(m.total_cost) : '—',
    ]),
    h(
      'td',
      { style: { fontFamily: 'var(--font-mono)', fontSize: '0.75rem' } },
      [ref],
    ),
    h('td', {}, [m.notes || '—']),
  ]);
};

const renderPagination = (meta, onPageChange) => {
  const page = Number(meta.page) || 1;
  const limit = Number(meta.limit) || 20;
  const total = Number(meta.total) || 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const label = total === 1 ? 'movimiento' : 'movimientos';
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

export default renderKardex;
