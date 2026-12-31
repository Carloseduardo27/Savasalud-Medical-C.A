/**
 * @file /src/models/services/audit.service.js
 * @description Reglas de dominio de auditoría. Solo lectura (audit_log es inmutable).
 */

import { AppError } from '../errors/AppError.js';
import auditRepository from '../repositories/audit.repository.js';

const toInt = (v, def, min, max) => {
  const n = Number.parseInt(v, 10);
  if (Number.isNaN(n)) return def;
  return Math.min(Math.max(n, min), max);
};

export const list = async (query) => {
  const page = toInt(query.page, 1, 1, 1000000);
  const limit = toInt(query.limit, 20, 1, 100);

  const { data, meta } = await auditRepository.list({
    entity_type: query.entity_type,
    entity_id: query.entity_id,
    user_id: query.user_id,
    action: query.action,
    fecha_desde: query.fecha_desde,
    fecha_hasta: query.fecha_hasta,
    page,
    limit,
  });

  return { data, meta };
};

export const getById = async (id) => {
  const row = await auditRepository.findByIdEnriched(id);
  if (!row) {
    throw new AppError('Registro de auditoría no encontrado', {
      status: 404,
      code: 'AUDIT_NOT_FOUND',
    });
  }
  return row;
};

export default { list, getById };

