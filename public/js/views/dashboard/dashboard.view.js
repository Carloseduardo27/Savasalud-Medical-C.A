/**
 * @file /public/js/views/dashboard/dashboard.view.js
 * @description Vista del dashboard ejecutivo. 4 KPI cards + 1 gráfico SVG
 * de productos sin movimiento. Solo renderiza, sin fetch.
 *
 * Range selector (7d/30d/90d) + refresh button + animaciones CSS sutiles.
 */

import { h, clear } from '../../utils/dom.js';
import { formatCurrency } from '../../utils/format.js';
import {
  createHorizontalBarChart,
  createSparkline,
} from '../../utils/charts.js';
// ============================================================
// Estilos (inject-once)
// ============================================================

const ensureStyles = () => {
  if (document.getElementById('dashboard-styles')) return;
  const style = document.createElement('style');
  style.id = 'dashboard-styles';
  style.textContent = `
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: var(--space-4);
      margin-bottom: var(--space-6);
    }
    .kpi-card {
      background: var(--color-bg-elevated);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      padding: var(--space-5);
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
      transition: transform 180ms ease-out, box-shadow 180ms ease-out;
      box-shadow: var(--shadow-sm);
    }
    .kpi-card:hover {
      transform: translateY(-2px);
      box-shadow: var(--shadow-md);
    }
    .kpi-card__header {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      margin-bottom: var(--space-2);
    }
    .kpi-card__icon {
      font-size: 1.25rem;
      line-height: 1;
    }
    .kpi-card__label {
      font-size: var(--text-xs);
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--color-text-muted);
    }
    .kpi-card__value {
      font-size: 1.75rem;
      font-weight: 700;
      color: var(--color-text);
      font-variant-numeric: tabular-nums;
      line-height: 1.2;
      margin: var(--space-2) 0;
    }

    .kpi-card__sparkline {
      display: flex;
      align-items: center;
      min-height: 28px;
      margin: var(--space-1) 0;
    }
    .kpi-card__footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-2);
      flex-wrap: wrap;
      font-size: var(--text-sm);
    }
    .kpi-card__subtext {
      font-size: var(--text-xs);
      color: var(--color-text-muted);
    }
    .kpi-card__link {
      font-size: var(--text-xs);
      color: var(--color-accent);
      text-decoration: none;
      font-weight: 500;
    }
    .kpi-card__link:hover {
      text-decoration: underline;
    }
    .dashboard-range-selector {
      display: inline-flex;
      gap: 2px;
      background: var(--color-bg-subtle);
      padding: 3px;
      border-radius: var(--radius-md);
      border: 1px solid var(--color-border);
    }
    .dashboard-range-selector button {
      padding: 0.25rem 0.75rem;
      border: 0;
      background: transparent;
      color: var(--color-text-muted);
      font-size: var(--text-xs);
      font-weight: 500;
      border-radius: var(--radius-sm);
      cursor: pointer;
      transition: all 150ms ease-out;
      font-family: inherit;
    }
    .dashboard-range-selector button:hover {
      color: var(--color-text);
    }
    .dashboard-range-selector button.is-active {
      background: var(--color-bg-elevated);
      color: var(--color-text);
      font-weight: 600;
      box-shadow: var(--shadow-sm);
    }
    .dashboard-refresh-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      border-radius: var(--radius-md);
      border: 1px solid var(--color-border);
      background: var(--color-bg-elevated);
      color: var(--color-text-muted);
      cursor: pointer;
      font-size: 1rem;
      transition: all 150ms ease-out;
      font-family: inherit;
    }
    .dashboard-refresh-btn:hover:not(:disabled) {
      color: var(--color-text);
      border-color: var(--color-border-strong);
      background: var(--color-bg-subtle);
    }
    .dashboard-refresh-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .dashboard-refresh-btn.is-spinning {
      animation: dashboard-spin 800ms linear infinite;
    }
    @keyframes dashboard-spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    .dashboard-chart-card {
      background: var(--color-bg-elevated);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      padding: var(--space-5);
      box-shadow: var(--shadow-sm);
    }
    .dashboard-chart-card__header {
      margin-bottom: var(--space-4);
    }
    .dashboard-chart-card__title {
      margin: 0;
      font-size: var(--text-lg);
      font-weight: 600;
    }
    .dashboard-chart-card__subtitle {
      margin: var(--space-1) 0 0 0;
      font-size: var(--text-sm);
      color: var(--color-text-muted);
    }
  `;
  document.head.appendChild(style);
};

// ============================================================
// Helpers de render
// ============================================================

const getDeltaBadge = (deltaPct, currentCount) => {
  if (
    deltaPct === null ||
    deltaPct === undefined ||
    Number.isNaN(Number(deltaPct))
  ) {
    return null;
  }

  if (currentCount === 0) {
    return { text: 'Sin ventas', className: 'badge--neutral' };
  }

  if (deltaPct === 100) {
    return {
      text: 'Nuevo',
      className: 'badge--info',
      title: 'Sin base de comparación',
    };
  }

  if (deltaPct === 0) {
    return { text: '0%', className: 'badge--neutral' };
  }

  const sign = deltaPct > 0 ? '↑' : '↓';
  const abs = Math.abs(deltaPct);
  return {
    text: `${sign} ${abs}%`,
    className: deltaPct > 0 ? 'badge--success' : 'badge--danger',
  };
};

const kpiCard = ({ icon, label, value, subtext, delta, link, sparkline }) => {
  return h('div', { class: 'kpi-card' }, [
    h('div', { class: 'kpi-card__header' }, [
      h('span', { class: 'kpi-card__icon', 'aria-hidden': 'true' }, [icon]),
      h('span', { class: 'kpi-card__label' }, [label]),
    ]),
    h('div', { class: 'kpi-card__value' }, [value]),
    sparkline ? h('div', { class: 'kpi-card__sparkline' }, [sparkline]) : null,
    h(
      'div',
      { class: 'kpi-card__footer' },
      [
        h('span', { class: 'kpi-card__subtext' }, [subtext || '']),
        delta
          ? h(
              'span',
              {
                class: `badge ${delta.className}`,
                title: delta.title || '',
              },
              [delta.text],
            )
          : link
            ? h('a', { class: 'kpi-card__link', href: link.href }, [link.label])
            : null,
      ].filter(Boolean),
    ),
  ]);
};

const rangeSelector = (currentRange, onChangeRange) => {
  const options = [
    { value: '7d', label: '7 días' },
    { value: '30d', label: '30 días' },
    { value: '90d', label: '90 días' },
  ];
  return h(
    'div',
    {
      class: 'dashboard-range-selector',
      role: 'group',
      'aria-label': 'Rango de tiempo',
    },
    options.map((o) =>
      h(
        'button',
        {
          type: 'button',
          class: o.value === currentRange ? 'is-active' : '',
          'aria-pressed': o.value === currentRange ? 'true' : 'false',
          onClick: () => onChangeRange?.(o.value),
        },
        [o.label],
      ),
    ),
  );
};

const refreshButton = (loading, onRefresh) => {
  return h(
    'button',
    {
      type: 'button',
      class: `dashboard-refresh-btn ${loading ? 'is-spinning' : ''}`,
      'aria-label': 'Actualizar datos',
      disabled: loading,
      onClick: () => onRefresh?.(),
    },
    ['⟳'],
  );
};

const pageHeader = (currentRange, loading, onChangeRange, onRefresh) => {
  return h('div', { class: 'page-header' }, [
    h('h1', { class: 'page-title' }, ['Dashboard']),
    h('div', { class: 'page-actions' }, [
      rangeSelector(currentRange, onChangeRange),
      refreshButton(loading, onRefresh),
    ]),
  ]);
};

const renderKpiGrid = (kpis, rangeDays, seriesPorDia) => {
  const ventasHoy = kpis.ventas_hoy || {};
  const ventasMes = kpis.ventas_mes || {};
  const stockCritico = kpis.stock_critico || { count: 0, items: [] };
  const criticalCount = Number(stockCritico.count) || 0;

  const series = Array.isArray(seriesPorDia) ? seriesPorDia : [];
  const totalSeries = series.map((d) => Number(d.total) || 0);
  const margenSeries = series.map((d) => Number(d.margen) || 0);

  const buildSpark = (data) => {
    if (data.length === 0) return null;
    const spark = createSparkline({
      data,
      width: 140,
      height: 28,
      strokeWidth: 1.5,
      fillOpacity: 0.15,
    });
    return spark.el;
  };

  const ventasSpark = buildSpark(totalSeries);
  const margenSpark = buildSpark(margenSeries);

  const cards = [
    kpiCard({
      icon: '💰',
      label: 'Ventas hoy',
      value: formatCurrency(ventasHoy.total || 0),
      subtext: `${ventasHoy.count || 0} venta${(ventasHoy.count || 0) === 1 ? '' : 's'}`,
      delta: getDeltaBadge(ventasHoy.delta_pct, ventasHoy.count || 0),
    }),
    kpiCard({
      icon: '📊',
      label: `Ventas (${rangeDays} días)`,
      value: formatCurrency(ventasMes.total || 0),
      subtext: `${ventasMes.count || 0} venta${(ventasMes.count || 0) === 1 ? '' : 's'}`,
      delta: getDeltaBadge(ventasMes.delta_pct, ventasMes.count || 0),
      sparkline: ventasSpark,
    }),
    kpiCard({
      icon: '📈',
      label: `Margen (${rangeDays} días)`,
      value: formatCurrency(ventasMes.margen || 0),
      subtext: `${kpis.margen_mes_pct || 0}% del total`,
      delta: null,
      sparkline: margenSpark,
    }),
    criticalCount === 0
      ? kpiCard({
          icon: '✅',
          label: 'Stock crítico',
          value: '0',
          subtext: 'Ningún producto crítico',
          delta: { text: 'Todo OK', className: 'badge--success' },
        })
      : kpiCard({
          icon: '⚠️',
          label: 'Stock crítico',
          value: String(criticalCount),
          subtext: `producto${criticalCount === 1 ? '' : 's'} bajo reorden`,
          link: { href: '#/stock/reorder', label: 'Ver →' },
        }),
  ];

  return h('div', { class: 'kpi-grid' }, cards);
};

const renderChartCard = (data, rangeDays, onBarClick) => {
  const chartData = data.map((item) => ({
    ...item,
    label: `${item.sku || '?'} — ${item.name || '?'}`,
    value: Number(item.money_stuck) || 0,
    secondary: `${item.qty_available || 0} UND en stock`,
  }));

  const chart = createHorizontalBarChart({
    data: chartData,
    valueFormatter: (v) => formatCurrency(v),
    onClick: (item) => onBarClick?.(item),
    emptyMessage: `Sin productos sin movimiento en los últimos ${rangeDays} días. Todos tus productos con stock han tenido ventas recientes.`,
    maxBars: 10,
    dangerThresholdDays: 60,
  });

  return h('div', { class: 'dashboard-chart-card' }, [
    h('div', { class: 'dashboard-chart-card__header' }, [
      h('h2', { class: 'dashboard-chart-card__title' }, [
        'Productos sin movimiento',
      ]),
      h('p', { class: 'dashboard-chart-card__subtitle' }, [
        `Últimos ${rangeDays} días sin ventas · stock inmovilizado en dinero`,
      ]),
    ]),
    chart.el,
  ]);
};

// ============================================================
// Export principal
// ============================================================

/**
 * @param {HTMLElement} mount
 * @param {{
 *   data?: object,
 *   range?: string,
 *   loading?: boolean,
 *   error?: unknown,
 *   onChangeRange?: (range: string) => void,
 *   onRefresh?: () => void,
 *   onBarClick?: (item: object) => void,
 * }} [opts]
 */
export const renderDashboard = (mount, opts = {}) => {
  ensureStyles();
  clear(mount);

  const data = opts.data || null;
  const currentRange = opts.range || '30d';
  const loading = Boolean(opts.loading);
  const error = opts.error || null;
  const onChangeRange = opts.onChangeRange;
  const onRefresh = opts.onRefresh;
  const onBarClick = opts.onBarClick;

  const header = pageHeader(currentRange, loading, onChangeRange, onRefresh);

  let content;
  if (error) {
    content = h('div', { class: 'card' }, [
      h('div', { class: 'empty-state' }, [
        h('h2', { class: 'empty-state__title' }, [
          'Error al cargar el dashboard',
        ]),
        h('p', { class: 'empty-state__hint' }, [
          'No se pudieron obtener los datos. Intenta refrescar o recarga la página.',
        ]),
      ]),
    ]);
  } else if (loading && !data) {
    content = h('div', { class: 'card' }, [
      h('div', { class: 'loading' }, ['Cargando dashboard...']),
    ]);
  } else if (!data) {
    content = h('div', { class: 'card' }, [
      h('div', { class: 'empty-state' }, [
        h('h2', { class: 'empty-state__title' }, ['Sin datos']),
        h('p', { class: 'empty-state__hint' }, [
          'Aún no hay datos para mostrar.',
        ]),
      ]),
    ]);
  } else {
    const rangeDays = Number(data.range_days) || 30;
    content = h('div', {}, [
      renderKpiGrid(
        data.kpis || {},
        rangeDays,
        data.series_ventas_por_dia || [],
      ),
      renderChartCard(
        Array.isArray(data.chart_productos_sin_movimiento)
          ? data.chart_productos_sin_movimiento
          : [],
        rangeDays,
        onBarClick,
      ),
    ]);
  }

  mount.appendChild(h('div', { class: 'page' }, [header, content]));
};

export default renderDashboard;
