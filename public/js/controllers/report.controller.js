/**
 * @file /public/js/controllers/report.controller.js
 * @description Controlador de reportes JSON. 4 tabs: stock, kardex,
 * purchases, sales. Sin paginación (reportes full). Filtros via query.
 */

import reportModel from '../models/report.model.js';
import productModel from '../models/product.model.js';
import customerModel from '../models/customer.model.js';
import router from '../core/router.js';
import toast from '../views/components/toast.view.js';
import { humanizeError } from '../utils/validators.js';
import { setupChrome } from './_chrome.js';

const reportsPage = async ({ view, mount, query }) => {
  setupChrome('Reportes');

  const tab = query?.tab || 'stock';
  const filters = {
    fecha_desde: query?.fecha_desde || '',
    fecha_hasta: query?.fecha_hasta || '',
    supplier_rif: query?.supplier_rif || '',
    customer_id: query?.customer_id || '',
    product_id: query?.product_id || '',
    includeZero: query?.includeZero !== 'false',
    includeInactive: query?.includeInactive === 'true',
  };

  // Cargar dropdowns según tab
  let products = [];
  let customers = [];
  try {
    if (tab === 'kardex') {
      const res = await productModel.list({
        includeInactive: true,
        limit: 500,
      });
      products = res.items;
    } else if (tab === 'sales') {
      const res = await customerModel.list({ limit: 500 });
      customers = res.items;
    }
  } catch (err) {
    if (err.code === 'UNAUTHENTICATED') {
      router.navigate('/login');
      return;
    }
    // continúa sin dropdowns
  }

  // Cargar reporte activo
  let reportData = null;
  let error = null;
  try {
    if (tab === 'stock') {
      reportData = await reportModel.getStockReport({
        includeZero: filters.includeZero ? 'true' : 'false',
        includeInactive: filters.includeInactive ? 'true' : 'false',
      });
    } else if (tab === 'kardex' && filters.product_id) {
      const q = { product_id: filters.product_id };
      if (filters.fecha_desde) q.fecha_desde = filters.fecha_desde;
      if (filters.fecha_hasta) q.fecha_hasta = filters.fecha_hasta;
      reportData = await reportModel.getKardexReport(q);
    } else if (tab === 'purchases') {
      const q = {};
      if (filters.fecha_desde) q.fecha_desde = filters.fecha_desde;
      if (filters.fecha_hasta) q.fecha_hasta = filters.fecha_hasta;
      if (filters.supplier_rif) q.supplier_rif = filters.supplier_rif;
      reportData = await reportModel.getPurchasesReport(q);
    } else if (tab === 'sales') {
      const q = {};
      if (filters.fecha_desde) q.fecha_desde = filters.fecha_desde;
      if (filters.fecha_hasta) q.fecha_hasta = filters.fecha_hasta;
      if (filters.customer_id) q.customer_id = filters.customer_id;
      reportData = await reportModel.getSalesReport(q);
    }
  } catch (err) {
    if (err.code === 'UNAUTHENTICATED') {
      router.navigate('/login');
      return;
    }
    error = err;
    toast.error(humanizeError(err.code, 'No se pudo cargar el reporte.'));
  }

  view(mount, {
    tab,
    filters,
    products,
    customers,
    reportData,
    loading: false,
    error,
    onChangeTab: (newTab) => router.navigate('/reports', { tab: newTab }),
    onApplyFilters: (newFilters) =>
      router.navigate('/reports', { tab, ...filters, ...newFilters }),
  });
};

export const reportController = { reportsPage };
export default reportController;
