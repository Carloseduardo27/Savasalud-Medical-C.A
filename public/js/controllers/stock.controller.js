/**
 * @file /public/js/controllers/stock.controller.js
 * @description Controladores de stock derivado (solo lectura — regla §4.1).
 * 3 páginas: listado, kardex por producto, reorder.
 *
 * Stock NO permite escritura directa — todo pasa por movimientos.
 */

import stockModel from '../models/stock.model.js';
import router from '../core/router.js';
import toast from '../views/components/toast.view.js';
import { humanizeError } from '../utils/validators.js';
import { setupChrome } from './_chrome.js';

// ============================================================
// Listado de stock
// ============================================================

const stockListPage = async ({ view, mount, query }) => {
  setupChrome('Stock');

  const params = {
    search: query?.search || '',
    category: query?.category || '',
    includeZero: query?.includeZero === 'true',
    includeInactive: query?.includeInactive === 'true',
    page: Number(query?.page) || 1,
    limit: 20,
  };

  try {
    const { items, meta } = await stockModel.list(params);
    view(mount, {
      items,
      meta,
      query: params,
      onFilter: (filters) =>
        router.navigate('/stock', { ...params, ...filters, page: 1 }),
      onPageChange: (page) => router.navigate('/stock', { ...params, page }),
    });
  } catch (err) {
    if (err.code === 'UNAUTHENTICATED') {
      router.navigate('/login');
      return;
    }
    toast.error(humanizeError(err.code, 'No se pudo cargar el stock.'));
    view(mount, {
      items: [],
      meta: { page: 1, limit: 20, total: 0 },
      query: params,
      error: err,
    });
  }
};

// ============================================================
// Kardex de producto
// ============================================================

const kardexPage = async ({ view, mount, params, query }) => {
  const productId = params.productId;
  setupChrome('Kardex');

  const filters = {
    fecha_desde: query?.fecha_desde || '',
    fecha_hasta: query?.fecha_hasta || '',
    tipo: query?.tipo || '',
    page: Number(query?.page) || 1,
    limit: 20,
  };

  try {
    const result = await stockModel.kardex(productId, filters);
    const movements = Array.isArray(result?.movements)
      ? result.movements
      : Array.isArray(result?.data)
        ? result.data
        : [];
    const meta = result?.meta ?? {
      page: filters.page,
      limit: filters.limit,
      total: movements.length,
    };

    view(mount, {
      product: result?.product ?? null,
      movements,
      meta,
      query: filters,
      onFilter: (newFilters) =>
        router.navigate(`/stock/${productId}/kardex`, {
          ...filters,
          ...newFilters,
          page: 1,
        }),
      onPageChange: (page) =>
        router.navigate(`/stock/${productId}/kardex`, { ...filters, page }),
      onBack: () => router.navigate('/stock'),
    });
  } catch (err) {
    if (err.status === 404) {
      toast.error('Producto no encontrado.');
      router.navigate('/stock');
      return;
    }
    if (err.code === 'UNAUTHENTICATED') {
      router.navigate('/login');
      return;
    }
    toast.error(humanizeError(err.code, 'No se pudo cargar el kardex.'));
    router.navigate('/stock');
  }
};

// ============================================================
// Reorder (productos bajo punto de reorden)
// ============================================================

const reorderPage = async ({ view, mount, query }) => {
  setupChrome('Reorden');

  const params = {
    category: query?.category || '',
    page: Number(query?.page) || 1,
    limit: 20,
  };

  try {
    const { items, meta } = await stockModel.reorder(params);
    view(mount, {
      items,
      meta,
      query: params,
      onFilter: (filters) =>
        router.navigate('/stock/reorder', { ...params, ...filters, page: 1 }),
      onPageChange: (page) =>
        router.navigate('/stock/reorder', { ...params, page }),
    });
  } catch (err) {
    if (err.code === 'UNAUTHENTICATED') {
      router.navigate('/login');
      return;
    }
    toast.error(humanizeError(err.code, 'No se pudo cargar el reorden.'));
    view(mount, {
      items: [],
      meta: { page: 1, limit: 20, total: 0 },
      query: params,
      error: err,
    });
  }
};

export const stockController = {
  stockListPage,
  kardexPage,
  reorderPage,
};

export default stockController;
