/**
 * @file /src/views/json/dashboard.view.js
 * @description Vista JSON del dashboard ejecutivo.
 */

export const dashboardView = {
  get: (data) => ({
    kpis: data.kpis,
    chart_productos_sin_movimiento: data.chart_productos_sin_movimiento,
    series_ventas_por_dia: data.series_ventas_por_dia,
    range_days: data.range_days,
  }),
};

export default dashboardView;
