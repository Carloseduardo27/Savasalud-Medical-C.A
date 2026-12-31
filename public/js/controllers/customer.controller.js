/**
 * @file /public/js/controllers/customer.controller.js
 * @description Controladores de clientes: listado, detalle, creación, edición.
 * Customers: RIF opcional (puede ser null), no único.
 */

import customerModel from '../models/customer.model.js';
import router from '../core/router.js';
import toast from '../views/components/toast.view.js';
import { confirmModal } from '../views/components/modal.view.js';
import { humanizeError } from '../utils/validators.js';
import { setupChrome } from './_chrome.js';

// ============================================================
// Listado
// ============================================================

const customersListPage = async ({ view, mount, query }) => {
  setupChrome('Clientes');

  const params = {
    includeInactive: query?.includeInactive === 'true',
    page: Number(query?.page) || 1,
    limit: 20,
  };

  try {
    const { items, meta } = await customerModel.list(params);
    view(mount, {
      items,
      meta,
      query: params,
      onPageChange: (page) =>
        router.navigate('/customers', { ...params, page }),
      onToggleInactive: () =>
        router.navigate('/customers', {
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
    toast.error(humanizeError(err.code, 'No se pudieron cargar los clientes.'));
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

const customerDetailPage = async ({ view, mount, params }) => {
  const customerId = params.id;
  setupChrome('Cliente');

  let customer;
  try {
    customer = await customerModel.getById(customerId);
  } catch (err) {
    if (err.status === 404) {
      toast.error('Cliente no encontrado.');
      router.navigate('/customers');
      return;
    }
    if (err.code === 'UNAUTHENTICATED') {
      router.navigate('/login');
      return;
    }
    toast.error(humanizeError(err.code, 'No se pudo cargar el cliente.'));
    router.navigate('/customers');
    return;
  }

  view(mount, {
    customer,
    onEdit: () => router.navigate(`/customers/${customerId}/edit`),
    onBack: () => router.navigate('/customers'),
    onDelete: async () => {
      const confirmed = await confirmModal({
        title: 'Eliminar cliente',
        message:
          'El cliente se marcará como inactivo. Seguirá visible con el filtro "incluir inactivos".',
        confirmLabel: 'Eliminar',
        danger: true,
      });
      if (!confirmed) return;

      try {
        await customerModel.softDelete(customerId);
        toast.success('Cliente eliminado.');
        router.navigate('/customers');
      } catch (err) {
        toast.error(humanizeError(err.code, 'No se pudo eliminar.'));
      }
    },
  });
};

// ============================================================
// Nuevo
// ============================================================

const customerNewPage = async ({ view, mount }) => {
  setupChrome('Nuevo cliente');

  view(mount, {
    onSubmit: async (data) => {
      try {
        const created = await customerModel.create(data);
        toast.success('Cliente creado.');
        router.navigate(`/customers/${created.id}`);
      } catch (err) {
        if (err.code === 'UNAUTHENTICATED') {
          router.navigate('/login');
          return;
        }
        throw err;
      }
    },
    onCancel: () => router.navigate('/customers'),
  });
};

// ============================================================
// Edición
// ============================================================

const customerEditPage = async ({ view, mount, params }) => {
  const customerId = params.id;
  setupChrome('Editar cliente');

  let customer;
  try {
    customer = await customerModel.getById(customerId);
  } catch (err) {
    if (err.status === 404) {
      toast.error('Cliente no encontrado.');
      router.navigate('/customers');
      return;
    }
    if (err.code === 'UNAUTHENTICATED') {
      router.navigate('/login');
      return;
    }
    toast.error(humanizeError(err.code, 'No se pudo cargar el cliente.'));
    router.navigate('/customers');
    return;
  }

  view(mount, {
    customer,
    onSubmit: async (data) => {
      try {
        await customerModel.update(customerId, data);
        toast.success('Cliente actualizado.');
        router.navigate(`/customers/${customerId}`);
      } catch (err) {
        if (err.code === 'UNAUTHENTICATED') {
          router.navigate('/login');
          return;
        }
        throw err;
      }
    },
    onCancel: () => router.navigate(`/customers/${customerId}`),
  });
};

export const customerController = {
  customersListPage,
  customerDetailPage,
  customerNewPage,
  customerEditPage,
};

export default customerController;
