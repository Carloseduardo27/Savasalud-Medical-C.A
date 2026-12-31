/**
 * @file /public/js/models/report.model.js
 * @description Modelo de reportes JSON. HTTP wrappers.
 * Sin DOM, sin window, sin fetch.
 */

import api from '../core/api.js';

const getStockReport = async (query = {}) => {
  return api.get('/api/reports/stock', { query });
};

const getKardexReport = async (query = {}) => {
  return api.get('/api/reports/kardex', { query });
};

const getPurchasesReport = async (query = {}) => {
  return api.get('/api/reports/purchases', { query });
};

const getSalesReport = async (query = {}) => {
  return api.get('/api/reports/sales', { query });
};

export const reportModel = {
  getStockReport,
  getKardexReport,
  getPurchasesReport,
  getSalesReport,
};

export default reportModel;
