/**
 * @file /public/js/controllers/audit.controller.js
 * @description Controladores de auditoría (solo lectura — audit_log inmutable §9.3).
 * 2 páginas: listado con filtros + detalle con diff.
 */

import auditModel from '../models/audit.model.js';
import router from '../core/router.js';
import toast from '../views/components/toast.view.js';
import { humanizeError } from '../utils/validators.js';
import { setupChrome } from './_chrome.js';

// ============================================================
// Listado
// ============================================================

const auditListPage = async ({ view, mount, query }) => {
  setupChrome('Auditoría');

  const params = {
    entity_type: query?.entity_type || '',
    entity_id: query?.entity_id || '',
    user_id: query?.user_id || '',
    action: query?.action || '',
    fecha_desde: query?.fecha_desde || '',
    fecha_hasta: query?.fecha_hasta || '',
    page: Number(query?.page) || 1,
    limit: 20,
  };

  try {
    const { items, meta } = await auditModel.list(params);
    view(mount, {
      items,
      meta,
      query: params,
      onFilter: (filters) =>
        router.navigate('/audit', { ...params, ...filters, page: 1 }),
      onPageChange: (page) => router.navigate('/audit', { ...params, page }),
    });
  } catch (err) {
    if (err.code === 'UNAUTHENTICATED') {
      router.navigate('/login');
      return;
    }
    toast.error(humanizeError(err.code, 'No se pudo cargar la auditoría.'));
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

const auditDetailPage = async ({ view, mount, params }) => {
  setupChrome('Detalle de auditoría');

  let audit;
  try {
    audit = await auditModel.getById(params.id);
  } catch (err) {
    if (err.status === 404) {
      toast.error('Registro de auditoría no encontrado.');
      router.navigate('/audit');
      return;
    }
    if (err.code === 'UNAUTHENTICATED') {
      router.navigate('/login');
      return;
    }
    toast.error(humanizeError(err.code, 'No se pudo cargar el registro.'));
    router.navigate('/audit');
    return;
  }

  view(mount, {
    audit,
    onBack: () => router.navigate('/audit'),
  });
};

export const auditController = {
  auditListPage,
  auditDetailPage,
};

export default auditController;
