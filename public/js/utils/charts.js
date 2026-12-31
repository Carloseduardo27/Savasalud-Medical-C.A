/**
 * @file /public/js/utils/charts.js
 * @description Helpers de gráficos SVG nativos. Sin librerías externas.
 *
 * SVG nativo = escalable, vectorial, animable con CSS, exportable a PDF.
 * Coherente con "vanilla JS" (§10.7 del prompt maestro).
 *
 * Helpers disponibles:
 *   - createHorizontalBarChart(opts) → { el, destroy }
 *
 * Reglas MVC: solo presentación (h(), format). Sin fetch, sin lógica de negocio.
 */

import { h } from './dom.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

// Colores inline (coherentes con base.css)
const getColors = () => {
  const isDark =
    document.documentElement.dataset.theme === 'dark' ||
    (document.documentElement.dataset.theme !== 'light' &&
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  return isDark
    ? {
        bgSubtle: '#334155',
        border: '#475569',
        text: '#f1f5f9',
        textMuted: '#94a3b8',
        accent: '#38bdf8',
        accentDark: '#0ea5e9',
        danger: '#f87171',
        dangerDark: '#ef4444',
        warning: '#fbbf24',
        warningDark: '#f59e0b',
      }
    : {
        bgSubtle: '#f1f5f9',
        border: '#e2e8f0',
        text: '#0f172a',
        textMuted: '#64748b',
        accent: '#38bdf8',
        accentDark: '#0ea5e9',
        danger: '#dc2626',
        dangerDark: '#b91c1c',
        warning: '#d97706',
        warningDark: '#b45309',
      };
};

/**
 * Crea un elemento SVG (namespace correcto).
 * @param {string} tag
 * @param {Record<string, unknown>} attrs
 * @param {Array<Node|string>} children
 * @returns {SVGElement}
 */
const svg = (tag, attrs = {}, children = []) => {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.setAttribute('class', String(v));
    else if (k.startsWith('on') && typeof v === 'function') {
      el.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (k === 'style' && typeof v === 'object') {
      for (const [sk, sv] of Object.entries(v)) {
        el.style.setProperty(sk, String(sv));
      }
    } else if (v === true) {
      el.setAttribute(k, '');
    } else {
      el.setAttribute(k, String(v));
    }
  }
  for (const child of [].concat(children)) {
    if (child === null || child === undefined || child === false) continue;
    if (typeof child === 'string' || typeof child === 'number') {
      el.appendChild(document.createTextNode(String(child)));
    } else if (child instanceof Node) {
      el.appendChild(child);
    }
  }
  return el;
};

/**
 * Trunca un texto a N caracteres con ellipsis.
 * @param {string} str
 * @param {number} max
 * @returns {string}
 */
const truncate = (str, max) => {
  const s = String(str || '');
  if (s.length <= max) return s;
  return s.slice(0, max - 1) + '…';
};

// ============================================================
// Horizontal Bar Chart
// ============================================================

/**
 * Gráfico de barras horizontal en SVG nativo.
 *
 * Layout:
 *   [label 1]  ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓  $ 12,500
 *   [label 2]  ▓▓▓▓▓▓▓▓▓▓▓▓▓  $ 8,200
 *   ...
 *
 * Features:
 *   - Barras animadas (CSS transition width)
 *   - Hover: highlight + tooltip flotante
 *   - Click: callback onClick(item) para navegar
 *   - Responsive (viewBox + preserveAspectRatio)
 *   - Empty state
 *   - Color condicional (danger si days_without_sale > 60)
 *
 * @param {{
 *   data: Array<{
 *     label: string,
 *     value: number,
 *     secondary?: string,
 *     days_without_sale?: number,
 *     product_id?: number,
 *     [key: string]: unknown
 *   }>,
 *   valueFormatter?: (v: number) => string,
 *   onClick?: (item: object) => void,
 *   emptyMessage?: string,
 *   maxBars?: number,
 *   dangerThresholdDays?: number,
 * }} opts
 * @returns {{ el: HTMLElement, destroy: () => void }}
 */
export const createHorizontalBarChart = (opts = {}) => {
  const data = Array.isArray(opts.data) ? opts.data : [];
  const valueFormatter =
    typeof opts.valueFormatter === 'function'
      ? opts.valueFormatter
      : (v) => String(v);
  const onClick = typeof opts.onClick === 'function' ? opts.onClick : null;
  const emptyMessage = opts.emptyMessage || 'Sin datos para mostrar';
  const maxBars = opts.maxBars || 10;
  const dangerThreshold = opts.dangerThresholdDays ?? 60;
  const COLORS = getColors();

  const wrapper = h('div', {
    class: 'chart-wrapper',
    style: {
      position: 'relative',
      width: '100%',
    },
  });

  // ---- Empty state ----
  if (data.length === 0) {
    wrapper.appendChild(
      h(
        'div',
        {
          style: {
            padding: '2rem 1rem',
            textAlign: 'center',
            color: COLORS.textMuted,
            fontSize: '0.875rem',
            background: COLORS.bgSubtle,
            borderRadius: '8px',
          },
        },
        [emptyMessage],
      ),
    );
    return { el: wrapper, destroy: () => wrapper.remove() };
  }

  // ---- Preparar datos ----
  const items = data.slice(0, maxBars);
  const maxValue = Math.max(...items.map((d) => Number(d.value) || 0), 1);

  // ---- Layout geometry (en unidades viewBox) ----
  const VB_WIDTH = 800;
  const PADDING_X = 20;
  const LABEL_WIDTH = 200;
  const VALUE_WIDTH = 120;
  const BAR_GAP = 12;
  const ROW_HEIGHT = 44;
  const HEADER_HEIGHT = 0; // sin header — el título lo pone el dashboard view
  const TOTAL_HEIGHT =
    HEADER_HEIGHT + items.length * (ROW_HEIGHT + BAR_GAP) + 20;

  const barMaxWidth = VB_WIDTH - PADDING_X * 2 - LABEL_WIDTH - VALUE_WIDTH;
  const barStartX = PADDING_X + LABEL_WIDTH;

  // ---- Crear SVG ----
  const svgEl = svg('svg', {
    xmlns: SVG_NS,
    viewBox: `0 0 ${VB_WIDTH} ${TOTAL_HEIGHT}`,
    preserveAspectRatio: 'xMidYMid meet',
    role: 'img',
    'aria-label': 'Gráfico de barras horizontales',
    style: {
      width: '100%',
      height: 'auto',
      display: 'block',
      'font-family': 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    },
  });

  // ---- Gradient defs ----
  const defs = svg('defs');
  const accentGradient = svg(
    'linearGradient',
    {
      id: 'bar-gradient-accent',
      x1: '0%',
      y1: '0%',
      x2: '100%',
      y2: '0%',
    },
    [
      svg('stop', { offset: '0%', 'stop-color': COLORS.accent }),
      svg('stop', { offset: '100%', 'stop-color': COLORS.accentDark }),
    ],
  );
  const dangerGradient = svg(
    'linearGradient',
    {
      id: 'bar-gradient-danger',
      x1: '0%',
      y1: '0%',
      x2: '100%',
      y2: '0%',
    },
    [
      svg('stop', { offset: '0%', 'stop-color': COLORS.danger }),
      svg('stop', { offset: '100%', 'stop-color': COLORS.dangerDark }),
    ],
  );
  defs.appendChild(accentGradient);
  defs.appendChild(dangerGradient);
  svgEl.appendChild(defs);

  // ---- Tooltip (fuera del SVG, absolute sobre wrapper) ----
  const tooltip = h('div', {
    style: {
      position: 'absolute',
      display: 'none',
      pointerEvents: 'none',
      background: COLORS.text,
      color: '#fff',
      padding: '0.5rem 0.75rem',
      borderRadius: '6px',
      fontSize: '0.75rem',
      lineHeight: '1.4',
      maxWidth: '260px',
      zIndex: '10',
      boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
      whiteSpace: 'pre-line',
    },
  });

  const showTooltip = (event, item) => {
    const secondary = item.secondary ? `\n${item.secondary}` : '';
    const days = item.days_without_sale
      ? `\n${item.days_without_sale} días sin venta`
      : '';
    tooltip.textContent = `${item.label}\n${valueFormatter(item.value)}${secondary}${days}`;
    tooltip.style.display = 'block';

    // Posición relativa al wrapper
    const rect = wrapper.getBoundingClientRect();
    let x = event.clientX - rect.left + 12;
    let y = event.clientY - rect.top + 12;

    // Evitar que se salga por la derecha
    const tipWidth = 260;
    if (x + tipWidth > rect.width) {
      x = rect.width - tipWidth - 8;
    }

    tooltip.style.left = `${x}px`;
    tooltip.style.top = `${y}px`;
  };

  const hideTooltip = () => {
    tooltip.style.display = 'none';
  };

  // ---- Renderizar cada barra ----
  const animations = []; // para cleanup

  items.forEach((item, idx) => {
    const value = Number(item.value) || 0;
    const pct = value / maxValue;
    const barWidth = barMaxWidth * pct;
    const y = 10 + idx * (ROW_HEIGHT + BAR_GAP);
    const isDanger =
      item.days_without_sale !== undefined &&
      Number(item.days_without_sale) > dangerThreshold;
    const gradientId = isDanger
      ? 'url(#bar-gradient-danger)'
      : 'url(#bar-gradient-accent)';

    // Label (izquierda)
    const labelEl = svg(
      'text',
      {
        x: PADDING_X,
        y: y + ROW_HEIGHT / 2,
        'dominant-baseline': 'middle',
        'text-anchor': 'start',
        fill: COLORS.text,
        'font-size': '13',
        'font-weight': '500',
        style: { userSelect: 'none' },
      },
      [truncate(item.label, 28)],
    );

    // Track (fondo gris de la barra)
    const trackEl = svg('rect', {
      x: barStartX,
      y: y + 8,
      width: barMaxWidth,
      height: ROW_HEIGHT - 16,
      rx: 4,
      ry: 4,
      fill: COLORS.bgSubtle,
      stroke: COLORS.border,
      'stroke-width': 1,
    });

    // Barra real (empieza en width 0, anima a barWidth)
    const barEl = svg('rect', {
      x: barStartX,
      y: y + 8,
      width: 0,
      height: ROW_HEIGHT - 16,
      rx: 4,
      ry: 4,
      fill: gradientId,
      style: {
        transition: 'width 600ms cubic-bezier(0.4, 0, 0.2, 1)',
        cursor: onClick ? 'pointer' : 'default',
      },
    });

    // Animación: disparar en next frame
    const rafId = requestAnimationFrame(() => {
      barEl.style.width = `${barWidth}px`;
      barEl.setAttribute('width', String(barWidth));
    });
    animations.push(rafId);

    // Value (derecha)
    const valueEl = svg(
      'text',
      {
        x: VB_WIDTH - PADDING_X,
        y: y + ROW_HEIGHT / 2,
        'dominant-baseline': 'middle',
        'text-anchor': 'end',
        fill: isDanger ? COLORS.danger : COLORS.text,
        'font-size': '13',
        'font-weight': '600',
        style: { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' },
      },
      [valueFormatter(value)],
    );

    // Hit area (rect invisible para todo el row) — mejores eventos hover/click
    const hitArea = svg('rect', {
      x: 0,
      y: y,
      width: VB_WIDTH,
      height: ROW_HEIGHT,
      fill: 'transparent',
      style: { cursor: onClick ? 'pointer' : 'default' },
    });

    // Eventos
    hitArea.addEventListener('mouseenter', (e) => {
      barEl.style.opacity = '0.85';
      showTooltip(e, item);
    });
    hitArea.addEventListener('mousemove', (e) => {
      showTooltip(e, item);
    });
    hitArea.addEventListener('mouseleave', () => {
      barEl.style.opacity = '1';
      hideTooltip();
    });

    if (onClick) {
      hitArea.addEventListener('click', () => {
        hideTooltip();
        onClick(item);
      });
    }

    // Orden de capas: track → bar → label → value → hitArea (on top)
    svgEl.appendChild(trackEl);
    svgEl.appendChild(barEl);
    svgEl.appendChild(labelEl);
    svgEl.appendChild(valueEl);
    svgEl.appendChild(hitArea);
  });

  wrapper.appendChild(svgEl);
  wrapper.appendChild(tooltip);

  // ---- destroy ----
  const destroy = () => {
    for (const rafId of animations) {
      cancelAnimationFrame(rafId);
    }
    wrapper.remove();
  };

  return { el: wrapper, destroy };
};






/**
 * Sparkline (mini line chart) en SVG nativo.
 * Ideal para tendencias dentro de tarjetas KPI.
 *
 * @param {{
 *   data: Array<number>,
 *   width?: number,
 *   height?: number,
 *   color?: string,
 *   strokeWidth?: number,
 *   fillOpacity?: number,
 * }} opts
 * @returns {{ el: SVGElement | HTMLElement, destroy: () => void }}
 */
export const createSparkline = (opts = {}) => {
  const values = Array.isArray(opts.data)
    ? opts.data.map((v) => Number(v) || 0)
    : [];
  const width = opts.width || 120;
  const height = opts.height || 32;
  const color = opts.color || getColors().accent;
  const strokeWidth = opts.strokeWidth || 1.5;
  const fillOpacity = opts.fillOpacity ?? 0.15;

  if (values.length === 0) {
    return {
      el: h('div', {
        style: { width: `${width}px`, height: `${height}px` },
      }),
      destroy: () => {},
    };
  }

  const maxVal = Math.max(...values);
  const minVal = Math.min(...values);
  const range = maxVal - minVal || 1;

  const padding = 2;
  const innerW = width - padding * 2;
  const innerH = height - padding * 2;
  const stepX = values.length > 1 ? innerW / (values.length - 1) : 0;

  const points = values.map((v, i) => {
    const x = padding + i * stepX;
    const y = padding + innerH - ((v - minVal) / range) * innerH;
    return [x, y];
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0].toFixed(2)} ${p[1].toFixed(2)}`)
    .join(' ');

  const areaPath = `${linePath} L ${points[points.length - 1][0].toFixed(2)} ${(height - padding).toFixed(2)} L ${points[0][0].toFixed(2)} ${(height - padding).toFixed(2)} Z`;

  const svgEl = svg(
    'svg',
    {
      xmlns: SVG_NS,
      viewBox: `0 0 ${width} ${height}`,
      preserveAspectRatio: 'xMidYMid meet',
      role: 'img',
      'aria-hidden': 'true',
      style: {
        width: `${width}px`,
        height: `${height}px`,
        display: 'block',
        overflow: 'visible',
      },
    },
    [
      svg('path', {
        d: areaPath,
        style: { fill: color, opacity: String(fillOpacity) },
      }),
      svg('path', {
        d: linePath,
        style: {
          fill: 'none',
          stroke: color,
          'stroke-width': String(strokeWidth),
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        },
      }),
    ],
  );

  return { el: svgEl, destroy: () => svgEl.remove() };
};

export default { createHorizontalBarChart, createSparkline };


