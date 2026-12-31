/**
 * @file /public/js/models/dashboard.model.js
 * @description Modelo del dashboard ejecutivo. HTTP wrapper.
 * Sin DOM, sin window, sin fetch.
 */

import api from '../core/api.js';

/**
 * Obtiene los datos completos del dashboard (KPIs + chart).
 * @param {string} [range='30d'] — '7d' | '30d' | '90d'
 * @returns {Promise<{
 *   kpis: {
 *     ventas_hoy: { count, total, margen, delta_pct },
 *     ventas_mes: { count, total, margen, delta_pct },
 *     margen_mes_pct: number,
 *     stock_critico: { count, items: Array }
 *   },
 *   chart_productos_sin_movimiento: Array,
 *   range_days: number
 * }>}
 */
const getDashboard = async (range = '30d') => {
  return api.get('/api/reports/dashboard', { query: { range } });
};

export const dashboardModel = { getDashboard };

export default dashboardModel;
