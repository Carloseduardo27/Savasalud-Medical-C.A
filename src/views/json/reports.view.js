/**
 * @file /src/views/json/reports.view.js
 * @description Vista JSON de reportes. Pass-through formatter.
 */

export const reportsView = {
  stock: (data) => data,
  kardex: (data) => data,
  purchases: (data) => data,
  sales: (data) => data,
};

export default reportsView;
