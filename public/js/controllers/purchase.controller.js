/**
 * @file /public/js/controllers/purchase.controller.js
 * @description Controladores de compras: listado (filtros), detalle (2 bloques
 * + items + PDF) y creación (form con fiscal + items + metadata + cálculo
 * en vivo).
 *
 * Compras son INMUTABLES — no hay edit/delete (blindaje fiscal §6.3).
 */

import purchaseModel from '../models/purchase.model.js';
import productModel from '../models/product.model.js';
import presentationModel from '../models/presentation.model.js';
import router from '../core/router.js';
import toast from '../views/components/toast.view.js';
import { humanizeError } from '../utils/validators.js';
import { setupChrome } from './_chrome.js';

// ============================================================
// Listado (filtros + paginación)
// ============================================================

const purchasesListPage = async ({ view, mount, query }) => {
  setupChrome('Compras');

  const params = {
    supplier_rif: query?.supplier_rif || '',
    invoice_number: query?.invoice_number || '',
    fecha_desde: query?.fecha_desde || '',
    fecha_hasta: query?.fecha_hasta || '',
    page: Number(query?.page) || 1,
    limit: 20,
  };

  try {
    const { items, meta } = await purchaseModel.list(params);
    view(mount, {
      items,
      meta,
      query: params,
      onFilter: (newFilters) =>
        router.navigate('/purchases', { ...params, ...newFilters, page: 1 }),
      onPageChange: (page) =>
        router.navigate('/purchases', { ...params, page }),
    });
  } catch (err) {
    if (err.code === 'UNAUTHENTICATED') {
      router.navigate('/login');
      return;
    }
    toast.error(humanizeError(err.code, 'No se pudieron cargar las compras.'));
    view(mount, {
      items: [],
      meta: { page: 1, limit: 20, total: 0 },
      query: params,
      error: err,
    });
  }
};

// ============================================================
// Detalle (fiscal readonly + metadata readonly + items + PDF)
// ============================================================

const purchaseDetailPage = async ({ view, mount, params }) => {
  const purchaseId = params.id;
  setupChrome('Detalle de compra');

  let data;
  try {
    data = await purchaseModel.getById(purchaseId);
  } catch (err) {
    if (err.status === 404) {
      toast.error('Compra no encontrada.');
      router.navigate('/purchases');
      return;
    }
    if (err.code === 'UNAUTHENTICATED') {
      router.navigate('/login');
      return;
    }
    toast.error(humanizeError(err.code, 'No se pudo cargar la compra.'));
    router.navigate('/purchases');
    return;
  }

  view(mount, {
    purchase: data.purchase,
    fiscal: data.fiscal,
    items: data.items,
    metadata: data.metadata,
    pdfUrl: purchaseModel.pdfUrl(purchaseId),
    onBack: () => router.navigate('/purchases'),
  });
};

// ============================================================
// Nueva compra (form)
// ============================================================

const purchaseNewPage = async ({ view, mount }) => {
  setupChrome('Nueva compra');

  // Cargar productos activos para los dropdowns
  let products = [];
  try {
    const result = await productModel.list({ limit: 200 });
    products = result.items;
  } catch (err) {
    if (err.code === 'UNAUTHENTICATED') {
      router.navigate('/login');
      return;
    }
    toast.error(
      humanizeError(err.code, 'No se pudieron cargar los productos.'),
    );
  }

  view(mount, {
    products,
    onLoadPresentations: async (productId) => {
      try {
        return await presentationModel.listByProduct(productId);
      } catch {
        return [];
      }
    },
    onSubmit: async (data) => {
      try {
        const result = await purchaseModel.create(data);
        toast.success('Compra registrada correctamente.');
        router.navigate(`/purchases/${result.purchase.id}`);
      } catch (err) {
        if (err.code === 'UNAUTHENTICATED') {
          router.navigate('/login');
          return;
        }
        throw err; // la vista maneja inline errors
      }
    },
    onCancel: () => router.navigate('/purchases'),
  });
};

export const purchaseController = {
  purchasesListPage,
  purchaseDetailPage,
  purchaseNewPage,
};

export default purchaseController;
