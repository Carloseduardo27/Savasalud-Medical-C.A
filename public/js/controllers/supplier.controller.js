/**
 * @file /public/js/controllers/supplier.controller.js
 * @description Controladores de proveedores: listado, detalle, creación, edición.
 * Proveedores no tienen lock ni nested — más simple que products.
 */

import supplierModel from '../models/supplier.model.js';
import router from '../core/router.js';
import toast from '../views/components/toast.view.js';
import { confirmModal } from '../views/components/modal.view.js';
import { humanizeError } from '../utils/validators.js';
import { setupChrome } from './_chrome.js';

// ============================================================
// Listado
// ============================================================

const suppliersListPage = async ({ view, mount, query }) => {
  setupChrome('Proveedores');

  const params = {
    includeInactive: query?.includeInactive === 'true',
    page: Number(query?.page) || 1,
    limit: 20,
  };

  try {
    const { items, meta } = await supplierModel.list(params);
    view(mount, {
      items,
      meta,
      query: params,
      onPageChange: (page) =>
        router.navigate('/suppliers', { ...params, page }),
      onToggleInactive: () =>
        router.navigate('/suppliers', {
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
      humanizeError(err.code, 'No se pudieron cargar los proveedores.'),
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
// Detalle
// ============================================================

const supplierDetailPage = async ({ view, mount, params }) => {
  const supplierId = params.id;
  setupChrome('Proveedor');

  let supplier;
  try {
    supplier = await supplierModel.getById(supplierId);
  } catch (err) {
    if (err.status === 404) {
      toast.error('Proveedor no encontrado.');
      router.navigate('/suppliers');
      return;
    }
    if (err.code === 'UNAUTHENTICATED') {
      router.navigate('/login');
      return;
    }
    toast.error(humanizeError(err.code, 'No se pudo cargar el proveedor.'));
    router.navigate('/suppliers');
    return;
  }

  view(mount, {
    supplier,
    onEdit: () => router.navigate(`/suppliers/${supplierId}/edit`),
    onBack: () => router.navigate('/suppliers'),
    onDelete: async () => {
      const confirmed = await confirmModal({
        title: 'Eliminar proveedor',
        message:
          'El proveedor se marcará como inactivo. Seguirá visible con el filtro "incluir inactivos".',
        confirmLabel: 'Eliminar',
        danger: true,
      });
      if (!confirmed) return;

      try {
        await supplierModel.softDelete(supplierId);
        toast.success('Proveedor eliminado.');
        router.navigate('/suppliers');
      } catch (err) {
        toast.error(humanizeError(err.code, 'No se pudo eliminar.'));
      }
    },
  });
};

// ============================================================
// Nuevo
// ============================================================

const supplierNewPage = async ({ view, mount }) => {
  setupChrome('Nuevo proveedor');

  view(mount, {
    onSubmit: async (data) => {
      try {
        const created = await supplierModel.create(data);
        toast.success('Proveedor creado.');
        router.navigate(`/suppliers/${created.id}`);
      } catch (err) {
        if (err.code === 'UNAUTHENTICATED') {
          router.navigate('/login');
          return;
        }
        throw err;
      }
    },
    onCancel: () => router.navigate('/suppliers'),
  });
};

// ============================================================
// Edición
// ============================================================

const supplierEditPage = async ({ view, mount, params }) => {
  const supplierId = params.id;
  setupChrome('Editar proveedor');

  let supplier;
  try {
    supplier = await supplierModel.getById(supplierId);
  } catch (err) {
    if (err.status === 404) {
      toast.error('Proveedor no encontrado.');
      router.navigate('/suppliers');
      return;
    }
    if (err.code === 'UNAUTHENTICATED') {
      router.navigate('/login');
      return;
    }
    toast.error(humanizeError(err.code, 'No se pudo cargar el proveedor.'));
    router.navigate('/suppliers');
    return;
  }

  view(mount, {
    supplier,
    onSubmit: async (data) => {
      try {
        await supplierModel.update(supplierId, data);
        toast.success('Proveedor actualizado.');
        router.navigate(`/suppliers/${supplierId}`);
      } catch (err) {
        if (err.code === 'UNAUTHENTICATED') {
          router.navigate('/login');
          return;
        }
        throw err;
      }
    },
    onCancel: () => router.navigate(`/suppliers/${supplierId}`),
  });
};

export const supplierController = {
  suppliersListPage,
  supplierDetailPage,
  supplierNewPage,
  supplierEditPage,
};

export default supplierController;
