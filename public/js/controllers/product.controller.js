/**
 * @file /public/js/controllers/product.controller.js
 * @description Controladores de productos: listado, detalle (con
 * presentaciones nested), creación y edición (con lock optimista).
 * Orquestan models + vistas + router. Delegación de DOM a las vistas.
 */

import productModel from '../models/product.model.js';
import presentationModel from '../models/presentation.model.js';
import router from '../core/router.js';
import toast from '../views/components/toast.view.js';
import { confirmModal } from '../views/components/modal.view.js';
import { humanizeError } from '../utils/validators.js';
import { setupChrome } from './_chrome.js';

// ============================================================
// Listado
// ============================================================

const productsListPage = async ({ view, mount, query }) => {
  setupChrome('Productos');

  const params = {
    includeInactive: query?.includeInactive === 'true',
    search: query?.search || '',
    page: Number(query?.page) || 1,
    limit: 20,
  };

  try {
    const { items, meta } = await productModel.list(params);
    view(mount, {
      items,
      meta,
      query: params,
      onSearch: (search) =>
        router.navigate('/products', { ...params, search, page: 1 }),
      onPageChange: (page) => router.navigate('/products', { ...params, page }),
      onToggleInactive: () =>
        router.navigate('/products', {
          ...params,
          includeInactive: params.includeInactive ? '' : 'true',
          page: 1,
        }),
    });
  } catch (err) {
    if (err.code === 'UNAUTHENTICATED') {
      router.navigate('/login');
      return;
    }
    toast.error(
      humanizeError(err.code, 'No se pudieron cargar los productos.'),
    );
    view(mount, {
      items: [],
      meta: { page: 1, limit: 20, total: 0 },
      query: params,
      error: err,
    });
  }
};

// ============================================================
// Detalle (producto + presentaciones nested)
// ============================================================

const productDetailPage = async ({ view, mount, params }) => {
  const productId = params.id;
  setupChrome('Producto');

  // Carga inicial del producto (crítica)
  let product;
  try {
    product = await productModel.getById(productId);
  } catch (err) {
    if (err.status === 404) {
      toast.error('Producto no encontrado.');
      router.navigate('/products');
      return;
    }
    if (err.code === 'UNAUTHENTICATED') {
      router.navigate('/login');
      return;
    }
    toast.error(humanizeError(err.code, 'No se pudo cargar el producto.'));
    router.navigate('/products');
    return;
  }

  // Carga de presentaciones (no crítica — si falla, mostramos producto igual)
  let presentations = [];
  try {
    presentations = await presentationModel.listByProduct(productId);
  } catch (err) {
    console.warn(
      '[product.controller] presentations load failed:',
      err?.message,
    );
    if (err.code !== 'UNAUTHENTICATED') {
      toast.warning('No se pudieron cargar las presentaciones.');
    }
  }

  // Función para re-render tras mutación de presentaciones
  const reloadPresentations = async () => {
    try {
      const fresh = await presentationModel.listByProduct(productId);
      presentations = fresh;
      renderDetail();
    } catch (err) {
      toast.error(humanizeError(err.code, 'No se pudo recargar.'));
    }
  };

  const renderDetail = () => {
    view(mount, {
      product,
      presentations,
      onEdit: () => router.navigate(`/products/${productId}/edit`),
      onBack: () => router.navigate('/products'),
      onDelete: async () => {
        const confirmed = await confirmModal({
          title: 'Eliminar producto',
          message:
            'El producto se marcará como inactivo. Seguirá visible con el filtro "incluir inactivos".',
          confirmLabel: 'Eliminar',
          danger: true,
        });
        if (!confirmed) return;

        try {
          await productModel.softDelete(productId);
          toast.success('Producto eliminado.');
          router.navigate('/products');
        } catch (err) {
          toast.error(humanizeError(err.code, 'No se pudo eliminar.'));
        }
      },
      onPresentationAdd: async (data) => {
        try {
          await presentationModel.create(productId, data);
          toast.success('Presentación agregada.');
          await reloadPresentations();
        } catch (err) {
          if (err.code === 'UNAUTHENTICATED') {
            router.navigate('/login');
            return;
          }
          toast.error(humanizeError(err.code, 'No se pudo agregar.'));
          throw err; // la vista muestra inline error si necesita
        }
      },
      onPresentationEdit: async (pid, data) => {
        try {
          await presentationModel.update(productId, pid, data);
          toast.success('Presentación actualizada.');
          await reloadPresentations();
        } catch (err) {
          if (err.code === 'UNAUTHENTICATED') {
            router.navigate('/login');
            return;
          }
          toast.error(humanizeError(err.code, 'No se pudo actualizar.'));
          throw err;
        }
      },
      onPresentationDelete: async (pid) => {
        const confirmed = await confirmModal({
          title: 'Eliminar presentación',
          message: '¿Eliminar esta presentación?',
          confirmLabel: 'Eliminar',
          danger: true,
        });
        if (!confirmed) return;

        try {
          await presentationModel.deleteById(productId, pid);
          toast.success('Presentación eliminada.');
          await reloadPresentations();
        } catch (err) {
          toast.error(humanizeError(err.code, 'No se pudo eliminar.'));
        }
      },
    });
  };

  renderDetail();
};

// ============================================================
// Nuevo producto
// ============================================================

const productNewPage = async ({ view, mount }) => {
  setupChrome('Nuevo producto');

  view(mount, {
    onSubmit: async (data) => {
      try {
        const created = await productModel.create(data);
        toast.success('Producto creado.');
        router.navigate(`/products/${created.id}`);
      } catch (err) {
        if (err.code === 'UNAUTHENTICATED') {
          router.navigate('/login');
          return;
        }
        // Re-throw para que la vista muestre errores inline (fields)
        throw err;
      }
    },
    onCancel: () => router.navigate('/products'),
  });
};

// ============================================================
// Edición (con lock optimista)
// ============================================================

const productEditPage = async ({ view, mount, params }) => {
  const productId = params.id;
  setupChrome('Editar producto');

  // 1) Cargar producto
  let product;
  try {
    product = await productModel.getById(productId);
  } catch (err) {
    if (err.status === 404) {
      toast.error('Producto no encontrado.');
      router.navigate('/products');
      return;
    }
    if (err.code === 'UNAUTHENTICATED') {
      router.navigate('/login');
      return;
    }
    toast.error(humanizeError(err.code, 'No se pudo cargar el producto.'));
    router.navigate('/products');
    return;
  }

  // 2) Adquirir lock (crítico — si está tomado, no permitimos editar)
  try {
    await productModel.acquireLock(productId);
  } catch (err) {
    if (err.code === 'PRODUCT_LOCKED') {
      const holder =
        err.details?.locked_by_nombre ||
        err.details?.locked_by_email ||
        'otro usuario';
      toast.error(
        `Producto bloqueado por ${holder}. Intenta más tarde o pide que libere el lock.`,
      );
      router.navigate(`/products/${productId}`);
      return;
    }
    if (err.code === 'UNAUTHENTICATED') {
      router.navigate('/login');
      return;
    }
    // Otro error (red, 500): continuar sin lock (best-effort)
    console.warn('[product.controller] lock acquire failed:', err?.message);
  }

  // 3) Cleanup: liberar lock al navegar fuera
  // El router guarda el return del controller y lo invoca en el próximo resolve.
  const cleanup = async () => {
    try {
      await productModel.releaseLock(productId);
    } catch (err) {
      // Ignorar: el lock pudo haber expirado o perdido. No bloquear la UI.
      console.warn('[product.controller] releaseLock failed:', err?.message);
    }
  };

  // 4) Render
  view(mount, {
    product,
    onSubmit: async (data) => {
      try {
        await productModel.update(productId, {
          version: product.version,
          ...data,
        });
        toast.success('Producto actualizado.');
        router.navigate(`/products/${productId}`);
      } catch (err) {
        if (err.code === 'UNAUTHENTICATED') {
          router.navigate('/login');
          return;
        }
        // Re-throw para que la vista muestre inline errors (CONCURRENT_EDIT, DUPLICATE_SKU, etc.)
        throw err;
      }
    },
    onCancel: () => router.navigate(`/products/${productId}`),
  });

  return cleanup;
};

export const productController = {
  productsListPage,
  productDetailPage,
  productNewPage,
  productEditPage,
};

export default productController;
