/**
 * @file /public/js/controllers/sale.controller.js
 * @description Controladores de ventas: listado (filtros), detalle (sale +
 * items con PEPS) y creación (form con búsqueda SKU/barcode + validación
 * de stock en vivo + carrito + submit).
 *
 * Ventas son INMUTABLES — no hay edit/delete (PEPS + audit trail).
 */

import saleModel from '../models/sale.model.js';
import stockModel from '../models/stock.model.js';
import customerModel from '../models/customer.model.js';
import presentationModel from '../models/presentation.model.js';
import router from '../core/router.js';
import toast from '../views/components/toast.view.js';
import { humanizeError } from '../utils/validators.js';
import { setupChrome } from './_chrome.js';

// ============================================================
// Listado (filtros + paginación)
// ============================================================

const salesListPage = async ({ view, mount, query }) => {
  setupChrome('Ventas');

  // Cargar customers para el dropdown de filtro (no crítico)
  let customers = [];
  try {
    const result = await customerModel.list({ limit: 200 });
    customers = result.items;
  } catch (err) {
    if (err.code === 'UNAUTHENTICATED') {
      router.navigate('/login');
      return;
    }
    console.warn('[sale.controller] customers load failed:', err?.message);
  }

  const params = {
    customer_id: query?.customer_id || '',
    fecha_desde: query?.fecha_desde || '',
    fecha_hasta: query?.fecha_hasta || '',
    page: Number(query?.page) || 1,
    limit: 20,
  };

  try {
    const { items, meta } = await saleModel.list(params);
    view(mount, {
      items,
      meta,
      customers,
      query: params,
      onFilter: (newFilters) =>
        router.navigate('/sales', { ...params, ...newFilters, page: 1 }),
      onPageChange: (page) => router.navigate('/sales', { ...params, page }),
    });
  } catch (err) {
    if (err.code === 'UNAUTHENTICATED') {
      router.navigate('/login');
      return;
    }
    toast.error(humanizeError(err.code, 'No se pudieron cargar las ventas.'));
    view(mount, {
      items: [],
      meta: { page: 1, limit: 20, total: 0 },
      customers,
      query: params,
      error: err,
    });
  }
};

// ============================================================
// Detalle (sale + items con PEPS)
// ============================================================

const saleDetailPage = async ({ view, mount, params }) => {
  const saleId = params.id;
  setupChrome('Detalle de venta');

  let data;
  try {
    data = await saleModel.getById(saleId);
  } catch (err) {
    if (err.status === 404) {
      toast.error('Venta no encontrada.');
      router.navigate('/sales');
      return;
    }
    if (err.code === 'UNAUTHENTICATED') {
      router.navigate('/login');
      return;
    }
    toast.error(humanizeError(err.code, 'No se pudo cargar la venta.'));
    router.navigate('/sales');
    return;
  }

  view(mount, {
    sale: data.sale,
    items: data.items,
    onBack: () => router.navigate('/sales'),
  });
};

// ============================================================
// Nueva venta (form con búsqueda + carrito + stock en vivo)
// ============================================================

const saleNewPage = async ({ view, mount }) => {
  setupChrome('Nueva venta');

  // Cargar customers para el dropdown de cliente (opcional)
  let customers = [];
  try {
    const result = await customerModel.list({ limit: 200 });
    customers = result.items;
  } catch (err) {
    if (err.code === 'UNAUTHENTICATED') {
      router.navigate('/login');
      return;
    }
    console.warn('[sale.controller] customers load failed:', err?.message);
  }

  view(mount, {
    customers,

    onSearchProducts: async (term) => {
      if (!term || term.trim().length < 1) return [];
      try {
        return await stockModel.search(term, { limit: 15 });
      } catch (err) {
        if (err.code === 'UNAUTHENTICATED') {
          router.navigate('/login');
          return [];
        }
        return [];
      }
    },

    onLoadPresentations: async (productId) => {
      try {
        return await presentationModel.listByProduct(productId);
      } catch {
        return [];
      }
    },

    onSubmit: async (data) => {
      try {
        const result = await saleModel.create(data);
        toast.success('Venta registrada correctamente.');
        router.navigate(`/sales/${result.sale.id}`);
      } catch (err) {
        if (err.code === 'UNAUTHENTICATED') {
          router.navigate('/login');
          return;
        }
        throw err;
      }
    },

    onCancel: () => router.navigate('/sales'),
  });
};

export const saleController = {
  salesListPage,
  saleDetailPage,
  saleNewPage,
};

export default saleController;
