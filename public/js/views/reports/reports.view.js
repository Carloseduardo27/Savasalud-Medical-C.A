/**
 * @file /public/js/views/reports/reports.view.js
 * @description Vista de reportes JSON. 4 tabs: stock, kardex, purchases, sales.
 * Solo renderiza (cero fetch). Usa helpers de dom.js + format.js.
 */

import { h, clear } from '../../utils/dom.js';
import {
  formatCurrency,
  formatNumber,
  formatDate,
  formatDateTime,
} from '../../utils/format.js';

const TABS = [
  { value: 'stock', label: 'Stock' },
  { value: 'kardex', label: 'Kardex' },
  { value: 'purchases', label: 'Compras' },
  { value: 'sales', label: 'Ventas' },
];

const ensureStyles = () => {
  if (document.getElementById('reports-styles')) return;
  const style = document.createElement('style');
  style.id = 'reports-styles';
  style.textContent = `
    .reports-tabs {
      display: flex;
      gap: 0.25rem;
      margin-bottom: 1rem;
      background: var(--color-bg-subtle);
      padding: 0.25rem;
      border-radius: var(--radius-md);
      border: 1px solid var(--color-border);
      width: fit-content;
      max-width: 100%;
      overflow-x: auto;
    }
    .reports-tabs button {
      padding: 0.5rem 1rem;
      border: 0;
      background: transparent;
      color: var(--color-text-muted);
      font-size: 0.875rem;
      font-weight: 500;
      border-radius: var(--radius-sm);
      cursor: pointer;
      transition: all 150ms ease-out;
      font-family: inherit;
      white-space: nowrap;
    }
    .reports-tabs button:hover {
      color: var(--color-text);
    }
    .reports-tabs button.is-active {
      background: var(--color-bg-elevated);
      color: var(--color-text);
      font-weight: 600;
      box-shadow: var(--shadow-sm);
    }
    .reports-kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
      gap: 0.75rem;
      margin-bottom: 1rem;
    }
    .reports-kpi {
      background: var(--color-bg-elevated);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      padding: 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      box-shadow: var(--shadow-sm);
    }
    .reports-kpi__label {
      font-size: 0.6875rem;
      font-weight: 600;
      color: var(--color-text-muted);
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .reports-kpi__value {
      font-size: 1.5rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      line-height: 1.2;
    }
  `;
  document.head.appendChild(style);
};

// ============================================================
// Helpers
// ============================================================

const kpiCard = (label, value, opts = {}) =>
  h('div', { class: 'reports-kpi' }, [
    h('div', { class: 'reports-kpi__label' }, [label]),
    h(
      'div',
      {
        class: 'reports-kpi__value',
        style: { color: opts.color || 'var(--color-text)' },
      },
      [String(value)],
    ),
  ]);

const kpiGrid = (cards) => h('div', { class: 'reports-kpi-grid' }, cards);

const stockStatusBadge = (status) => {
  const cls =
    status === 'ok'
      ? 'badge--success'
      : status === 'zero'
        ? 'badge--danger'
        : 'badge--warning';
  return h('span', { class: `badge ${cls}` }, [status]);
};

const dataTable = ({
  title,
  subtitle,
  columns,
  rows,
  emptyMessage = 'Sin datos',
}) => {
  if (!rows || rows.length === 0) {
    return h('div', { class: 'card' }, [
      h('div', { class: 'card__header' }, [
        h('h2', { class: 'card__title' }, [title]),
      ]),
      h('div', { class: 'empty-state', style: { padding: '1rem' } }, [
        h('p', { class: 'empty-state__hint' }, [emptyMessage]),
      ]),
    ]);
  }
  return h('div', { class: 'card' }, [
    h('div', { class: 'card__header' }, [
      h(
        'div',
        {},
        [
          h('h2', { class: 'card__title' }, [`${title} (${rows.length})`]),
          subtitle
            ? h(
                'p',
                { class: 'form-hint', style: { margin: '0.25rem 0 0 0' } },
                [subtitle],
              )
            : null,
        ].filter(Boolean),
      ),
    ]),
    h('div', { class: 'table-wrapper' }, [
      h('table', { class: 'table' }, [
        h('thead', {}, [
          h(
            'tr',
            {},
            columns.map((c) =>
              h('th', { class: c.align === 'right' ? 'num' : '' }, [c.label]),
            ),
          ),
        ]),
        h(
          'tbody',
          {},
          rows.map((row) =>
            h(
              'tr',
              {},
              columns.map((c) => {
                const value =
                  typeof c.render === 'function'
                    ? c.render(row)
                    : (row[c.field] ?? '—');
                return h('td', { class: c.align === 'right' ? 'num' : '' }, [
                  value,
                ]);
              }),
            ),
          ),
        ),
      ]),
    ]),
  ]);
};

const renderError = (error) =>
  h('div', { class: 'card' }, [
    h('div', { class: 'empty-state' }, [
      h('h2', { class: 'empty-state__title' }, ['Error al cargar el reporte']),
      h('p', { class: 'empty-state__hint' }, [
        error?.message || 'No se pudo obtener el reporte. Recarga la página.',
      ]),
    ]),
  ]);

const renderEmpty = (msg) =>
  h('div', { class: 'card' }, [
    h('div', { class: 'empty-state' }, [
      h('p', { class: 'empty-state__hint' }, [msg]),
    ]),
  ]);

// ============================================================
// Filters builders
// ============================================================

const dateRangeRow = (filters) => {
  const desde = h('input', {
    class: 'form-input',
    type: 'date',
    value: filters.fecha_desde || '',
  });
  const hasta = h('input', {
    class: 'form-input',
    type: 'date',
    value: filters.fecha_hasta || '',
  });
  return {
    node: h('div', { class: 'form-row form-row--2' }, [
      h('div', { class: 'form-field' }, [
        h('label', { class: 'form-label' }, ['Desde']),
        desde,
      ]),
      h('div', { class: 'form-field' }, [
        h('label', { class: 'form-label' }, ['Hasta']),
        hasta,
      ]),
    ]),
    getValues: () => ({ fecha_desde: desde.value, fecha_hasta: hasta.value }),
  };
};

// ============================================================
// Tabs
// ============================================================

const renderStockTab = (data, filters, onApply) => {
  const summary = data.summary || {};
  const items = data.items || [];
  const byCategory = summary.by_category || [];

  const includeZeroCb = h('input', { type: 'checkbox' });
  includeZeroCb.checked = filters.includeZero !== false;
  const includeInactiveCb = h('input', { type: 'checkbox' });
  includeInactiveCb.checked = filters.includeInactive === true;

  const filtersForm = h(
    'form',
    {
      class: 'card',
      onSubmit: (e) => {
        e.preventDefault();
        onApply({
          includeZero: includeZeroCb.checked ? 'true' : 'false',
          includeInactive: includeInactiveCb.checked ? 'true' : 'false',
        });
      },
    },
    [
      h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '1rem' } }, [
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
          [includeZeroCb, 'Incluir productos sin stock'],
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
          [includeInactiveCb, 'Incluir productos inactivos'],
        ),
      ]),
      h('div', { class: 'page-actions', style: { marginTop: '0.75rem' } }, [
        h('button', { class: 'btn btn--primary', type: 'submit' }, ['Aplicar']),
      ]),
    ],
  );

  const summaryGrid = kpiGrid([
    kpiCard('Productos', summary.total_products || 0),
    kpiCard('Unidades', formatNumber(summary.total_units || 0, 2)),
    kpiCard('Valor total', formatCurrency(summary.total_value || 0)),
    kpiCard('Bajo mínimo', summary.low_stock_count || 0, {
      color: 'var(--color-warning)',
    }),
    kpiCard('Sin stock', summary.out_of_stock_count || 0, {
      color: 'var(--color-danger)',
    }),
  ]);

  const byCatTable = dataTable({
    title: 'Por categoría',
    columns: [
      { label: 'Categoría', render: (r) => r.category },
      { label: 'Productos', align: 'right', render: (r) => String(r.products) },
      {
        label: 'Unidades',
        align: 'right',
        render: (r) => formatNumber(r.units, 2),
      },
      {
        label: 'Valor',
        align: 'right',
        render: (r) => formatCurrency(r.value),
      },
    ],
    rows: byCategory,
    emptyMessage: 'Sin categorías',
  });

  const itemsTable = dataTable({
    title: 'Productos',
    columns: [
      {
        label: 'SKU',
        render: (r) =>
          h('span', { style: { fontFamily: 'var(--font-mono)' } }, [r.sku]),
      },
      { label: 'Producto', render: (r) => r.name },
      { label: 'Categoría', render: (r) => r.category || '—' },
      {
        label: 'Stock',
        align: 'right',
        render: (r) =>
          `${formatNumber(r.qty_available, 2)} ${r.base_unit || ''}`,
      },
      {
        label: 'Mín',
        align: 'right',
        render: (r) => formatNumber(r.stock_minimo, 2),
      },
      {
        label: 'Reorden',
        align: 'right',
        render: (r) => formatNumber(r.punto_reorden, 2),
      },
      { label: 'Estado', render: (r) => stockStatusBadge(r.stock_status) },
      {
        label: 'Costo prom.',
        align: 'right',
        render: (r) => formatCurrency(r.avg_cost),
      },
      {
        label: 'Valor',
        align: 'right',
        render: (r) => formatCurrency(r.total_value),
      },
    ],
    rows: items,
    emptyMessage: 'Sin productos.',
  });

  return h('div', {}, [filtersForm, summaryGrid, byCatTable, itemsTable]);
};

const renderKardexFilters = (filters, products, onApply) => {
  const productSelect = h('select', { class: 'form-select' }, [
    h('option', { value: '' }, ['— Selecciona un producto —']),
    ...products.map((p) =>
      h('option', { value: String(p.id) }, [`${p.sku} — ${p.name}`]),
    ),
  ]);
  if (filters.product_id) productSelect.value = String(filters.product_id);

  const dateRange = dateRangeRow(filters);

  return h(
    'form',
    {
      class: 'card',
      onSubmit: (e) => {
        e.preventDefault();
        onApply({
          product_id: productSelect.value,
          ...dateRange.getValues(),
        });
      },
    },
    [
      h('div', { class: 'form-field' }, [
        h('label', { class: 'form-label form-label--required' }, ['Producto']),
        productSelect,
      ]),
      h('div', { style: { marginTop: '0.75rem' } }, [dateRange.node]),
      h('div', { class: 'page-actions', style: { marginTop: '0.75rem' } }, [
        h('button', { class: 'btn btn--primary', type: 'submit' }, ['Aplicar']),
      ]),
    ],
  );
};

const renderKardexSection = (data, filters, products, onApply, error) => {
  const filtersCard = renderKardexFilters(filters, products, onApply);

  if (error) {
    return h('div', {}, [filtersCard, renderError(error)]);
  }
  if (!data) {
    return h('div', {}, [
      filtersCard,
      renderEmpty('Selecciona un producto para ver su kardex.'),
    ]);
  }

  const p = data.product || {};
  const summary = data.summary || {};
  const movements = data.movements || [];

  const productCard = h('div', { class: 'card' }, [
    h('div', { class: 'card__header' }, [
      h('h2', { class: 'card__title' }, [`${p.sku} — ${p.name}`]),
    ]),
    h('p', { class: 'form-hint', style: { margin: 0 } }, [
      `Unidad base: ${p.base_unit || 'UND'}`,
    ]),
  ]);

  const summaryGrid = kpiGrid([
    kpiCard('Saldo inicial', formatNumber(summary.opening_balance || 0, 2)),
    kpiCard('Saldo final', formatNumber(summary.closing_balance || 0, 2), {
      color: 'var(--color-accent)',
    }),
    kpiCard('Total entradas', formatNumber(summary.total_in || 0, 2), {
      color: 'var(--color-success)',
    }),
    kpiCard('Total salidas', formatNumber(summary.total_out || 0, 2), {
      color: 'var(--color-danger)',
    }),
    kpiCard('Movimientos', summary.total_movements || 0),
  ]);

  const movementsTable = dataTable({
    title: 'Movimientos',
    columns: [
      { label: 'Fecha', render: (m) => formatDateTime(m.created_at) },
      {
        label: 'Tipo',
        render: (m) => h('span', { class: 'badge badge--neutral' }, [m.tipo]),
      },
      {
        label: 'Cantidad',
        align: 'right',
        render: (m) => formatNumber(m.qty_base, 2),
      },
      {
        label: 'Costo unit.',
        align: 'right',
        render: (m) =>
          m.unit_cost != null ? formatCurrency(m.unit_cost) : '—',
      },
      {
        label: 'Total',
        align: 'right',
        render: (m) =>
          m.total_cost != null ? formatCurrency(m.total_cost) : '—',
      },
      {
        label: 'Referencia',
        render: (m) =>
          m.reference_type && m.reference_id
            ? `${m.reference_type} #${m.reference_id}`
            : '—',
      },
      {
        label: 'Usuario',
        render: (m) => (m.user ? m.user.nombre || m.user.email : '—'),
      },
      {
        label: 'Saldo',
        align: 'right',
        render: (m) => formatNumber(m.running_balance, 2),
      },
    ],
    rows: movements,
    emptyMessage: 'Sin movimientos en el rango.',
  });

  return h('div', {}, [filtersCard, productCard, summaryGrid, movementsTable]);
};

const renderPurchasesTab = (data, filters, onApply) => {
  const summary = data.summary || {};
  const items = data.items || [];
  const bySupplier = summary.by_supplier || [];

  const dateRange = dateRangeRow(filters);
  const rifInput = h('input', {
    class: 'form-input',
    type: 'text',
    placeholder: 'J-12345678-9',
    value: filters.supplier_rif || '',
  });

  const filtersForm = h(
    'form',
    {
      class: 'card',
      onSubmit: (e) => {
        e.preventDefault();
        onApply({
          ...dateRange.getValues(),
          supplier_rif: rifInput.value.trim().toUpperCase(),
        });
      },
    },
    [
      dateRange.node,
      h('div', { class: 'form-field', style: { marginTop: '0.75rem' } }, [
        h('label', { class: 'form-label' }, ['RIF proveedor']),
        rifInput,
      ]),
      h('div', { class: 'page-actions', style: { marginTop: '0.75rem' } }, [
        h('button', { class: 'btn btn--primary', type: 'submit' }, ['Aplicar']),
      ]),
    ],
  );

  const summaryGrid = kpiGrid([
    kpiCard('Compras', summary.total_purchases || 0),
    kpiCard('Subtotal', formatCurrency(summary.total_subtotal_base || 0)),
    kpiCard('IVA', formatCurrency(summary.total_iva || 0)),
    kpiCard('Flete', formatCurrency(summary.total_freight || 0)),
    kpiCard('Total', formatCurrency(summary.total_amount || 0)),
  ]);

  const bySupplierTable = dataTable({
    title: 'Por proveedor',
    columns: [
      {
        label: 'RIF',
        render: (r) =>
          h('span', { style: { fontFamily: 'var(--font-mono)' } }, [
            r.supplier_rif,
          ]),
      },
      { label: 'Razón social', render: (r) => r.supplier_legal_name },
      { label: 'Compras', align: 'right', render: (r) => String(r.count) },
      {
        label: 'Total',
        align: 'right',
        render: (r) => formatCurrency(r.total),
      },
    ],
    rows: bySupplier,
    emptyMessage: 'Sin proveedores',
  });

  const itemsTable = dataTable({
    title: 'Compras',
    columns: [
      {
        label: 'N°',
        render: (r) =>
          h(
            'a',
            {
              href: `#/purchases/${r.id}`,
              style: { fontFamily: 'var(--font-mono)' },
            },
            [`#${r.id}`],
          ),
      },
      { label: 'Fecha', render: (r) => formatDate(r.issue_date) },
      { label: 'Proveedor', render: (r) => r.supplier_legal_name },
      {
        label: 'RIF',
        render: (r) =>
          h('span', { style: { fontFamily: 'var(--font-mono)' } }, [
            r.supplier_rif,
          ]),
      },
      { label: 'Factura', render: (r) => r.invoice_number },
      { label: 'Control', render: (r) => r.control_number },
      {
        label: 'Subtotal',
        align: 'right',
        render: (r) => formatCurrency(r.subtotal_base),
      },
      {
        label: 'IVA',
        align: 'right',
        render: (r) => formatCurrency(r.iva_total),
      },
      {
        label: 'Total',
        align: 'right',
        render: (r) => formatCurrency(r.total),
      },
      { label: 'Ítems', align: 'right', render: (r) => String(r.items_count) },
    ],
    rows: items,
    emptyMessage: 'Sin compras en el rango.',
  });

  return h('div', {}, [filtersForm, summaryGrid, bySupplierTable, itemsTable]);
};

const renderSalesTab = (data, filters, customers, onApply) => {
  const summary = data.summary || {};
  const items = data.items || [];
  const byDay = summary.by_day || [];
  const byProduct = summary.by_product || [];

  const dateRange = dateRangeRow(filters);
  const customerSelect = h('select', { class: 'form-select' }, [
    h('option', { value: '' }, ['— Todos los clientes —']),
    ...customers.map((c) => h('option', { value: String(c.id) }, [c.name])),
  ]);
  if (filters.customer_id) customerSelect.value = String(filters.customer_id);

  const filtersForm = h(
    'form',
    {
      class: 'card',
      onSubmit: (e) => {
        e.preventDefault();
        onApply({
          ...dateRange.getValues(),
          customer_id: customerSelect.value,
        });
      },
    },
    [
      dateRange.node,
      h('div', { class: 'form-field', style: { marginTop: '0.75rem' } }, [
        h('label', { class: 'form-label' }, ['Cliente']),
        customerSelect,
      ]),
      h('div', { class: 'page-actions', style: { marginTop: '0.75rem' } }, [
        h('button', { class: 'btn btn--primary', type: 'submit' }, ['Aplicar']),
      ]),
    ],
  );

  const margenPct = Number(summary.margen_pct) || 0;
  const summaryGrid = kpiGrid([
    kpiCard('Ventas', summary.total_sales || 0),
    kpiCard('Total', formatCurrency(summary.total_amount || 0)),
    kpiCard('Costo PEPS', formatCurrency(summary.total_costo_peps || 0)),
    kpiCard('Margen', formatCurrency(summary.total_margen || 0), {
      color:
        (summary.total_margen || 0) < 0
          ? 'var(--color-danger)'
          : 'var(--color-success)',
    }),
    kpiCard('Margen %', `${margenPct}%`, {
      color: margenPct < 0 ? 'var(--color-danger)' : 'var(--color-success)',
    }),
  ]);

  const byDayTable = dataTable({
    title: 'Por día',
    columns: [
      { label: 'Fecha', render: (r) => formatDate(r.fecha) },
      { label: 'Ventas', align: 'right', render: (r) => String(r.count) },
      {
        label: 'Total',
        align: 'right',
        render: (r) => formatCurrency(r.total),
      },
      {
        label: 'Margen',
        align: 'right',
        render: (r) =>
          h(
            'span',
            {
              class: `badge ${(r.margen || 0) < 0 ? 'badge--danger' : 'badge--success'}`,
            },
            [formatCurrency(r.margen)],
          ),
      },
    ],
    rows: byDay,
    emptyMessage: 'Sin ventas en el rango.',
  });

  const byProductTable = dataTable({
    title: 'Por producto',
    subtitle: 'Margen bruto (sin descuento de venta)',
    columns: [
      {
        label: 'SKU',
        render: (r) =>
          h('span', { style: { fontFamily: 'var(--font-mono)' } }, [r.sku]),
      },
      { label: 'Producto', render: (r) => r.name },
      {
        label: 'Cant. vendida',
        align: 'right',
        render: (r) => formatNumber(r.qty_sold, 2),
      },
      {
        label: 'Total',
        align: 'right',
        render: (r) => formatCurrency(r.total),
      },
      {
        label: 'Costo PEPS',
        align: 'right',
        render: (r) => formatCurrency(r.costo_peps),
      },
      {
        label: 'Margen',
        align: 'right',
        render: (r) =>
          h(
            'span',
            {
              class: `badge ${(r.margen || 0) < 0 ? 'badge--danger' : 'badge--success'}`,
            },
            [formatCurrency(r.margen)],
          ),
      },
    ],
    rows: byProduct,
    emptyMessage: 'Sin productos vendidos.',
  });

  const itemsTable = dataTable({
    title: 'Ventas',
    columns: [
      {
        label: 'N°',
        render: (r) =>
          h(
            'a',
            {
              href: `#/sales/${r.id}`,
              style: { fontFamily: 'var(--font-mono)' },
            },
            [`#${r.id}`],
          ),
      },
      { label: 'Fecha', render: (r) => formatDateTime(r.created_at) },
      { label: 'Cliente', render: (r) => r.customer_name || '—' },
      {
        label: 'Subtotal',
        align: 'right',
        render: (r) => formatCurrency(r.subtotal),
      },
      {
        label: 'Descuento',
        align: 'right',
        render: (r) => formatCurrency(r.discount),
      },
      {
        label: 'Total',
        align: 'right',
        render: (r) => formatCurrency(r.total),
      },
      {
        label: 'Costo PEPS',
        align: 'right',
        render: (r) => formatCurrency(r.costo_peps_total),
      },
      {
        label: 'Margen',
        align: 'right',
        render: (r) =>
          h(
            'span',
            {
              class: `badge ${(r.margen || 0) < 0 ? 'badge--danger' : 'badge--success'}`,
            },
            [formatCurrency(r.margen)],
          ),
      },
    ],
    rows: items,
    emptyMessage: 'Sin ventas en el rango.',
  });

  return h('div', {}, [
    filtersForm,
    summaryGrid,
    byDayTable,
    byProductTable,
    itemsTable,
  ]);
};

// ============================================================
// Main
// ============================================================

export const renderReports = (mount, opts = {}) => {
  clear(mount);
  ensureStyles();

  const tab = opts.tab || 'stock';
  const filters = opts.filters || {};
  const reportData = opts.reportData || null;
  const products = opts.products || [];
  const customers = opts.customers || [];
  const loading = Boolean(opts.loading);
  const error = opts.error || null;
  const onChangeTab = opts.onChangeTab || (() => {});
  const onApplyFilters = opts.onApplyFilters || (() => {});

  const pageHeader = h('div', { class: 'page-header' }, [
    h('h1', { class: 'page-title' }, ['Reportes']),
  ]);

  const tabsBar = h(
    'div',
    { class: 'reports-tabs', role: 'tablist' },
    TABS.map((t) =>
      h(
        'button',
        {
          type: 'button',
          class: t.value === tab ? 'is-active' : '',
          role: 'tab',
          'aria-selected': t.value === tab ? 'true' : 'false',
          onClick: () => onChangeTab(t.value),
        },
        [t.label],
      ),
    ),
  );

  let content;
  if (tab === 'kardex') {
    content = renderKardexSection(
      error ? null : reportData,
      filters,
      products,
      onApplyFilters,
      error,
    );
  } else if (error) {
    content = renderError(error);
  } else if (loading) {
    content = h('div', { class: 'card' }, [
      h('div', { class: 'loading' }, ['Cargando reporte...']),
    ]);
  } else if (!reportData) {
    content = renderEmpty('No hay datos disponibles.');
  } else if (tab === 'stock') {
    content = renderStockTab(reportData, filters, onApplyFilters);
  } else if (tab === 'purchases') {
    content = renderPurchasesTab(reportData, filters, onApplyFilters);
  } else if (tab === 'sales') {
    content = renderSalesTab(reportData, filters, customers, onApplyFilters);
  }

  mount.appendChild(
    h('div', { class: 'page' }, [pageHeader, tabsBar, content]),
  );
};

export default renderReports;
