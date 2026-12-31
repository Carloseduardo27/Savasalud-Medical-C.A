/**
 * @file /src/models/services/supplier.service.js
 * @description Reglas de dominio de proveedores. No conoce HTTP.
 */

import { AppError } from '../errors/AppError.js';
import { toPublicSupplier } from '../entities/Supplier.entity.js';
import supplierRepository from '../repositories/supplier.repository.js';
import auditRepository from '../repositories/audit.repository.js';
import { withTransaction } from '../../config/db.js';
import {
  validateSupplierCreatePayload,
  validateSupplierUpdatePayload,
} from '../validators/supplier.validator.js';

const fieldsMessage = (errors) =>
  errors.map(({ field, message }) => `${field}: ${message}`).join('; ');

const normalizeRif = (rif) => {
  if (rif === null || rif === undefined) return null;
  if (typeof rif !== 'string') return rif;
  const trimmed = rif.trim();
  return trimmed === '' ? null : trimmed;
};

export const create = async (payload, user, ipAddress) => {
  const v = validateSupplierCreatePayload(payload);
  if (!v.valid) {
    throw new AppError(`Datos inválidos: ${fieldsMessage(v.errors)}`, {
      status: 422,
      code: 'VALIDATION_FAILED',
      details: { fields: v.errors },
    });
  }

  const rif = payload.rif.trim();

  try {
    const created = await withTransaction(async (client) => {
      const dupRif = await supplierRepository.findByRif(rif, null, client);
      if (dupRif) {
        throw new AppError('RIF ya existe', {
          status: 409,
          code: 'DUPLICATE_RIF',
        });
      }

      const supplier = await supplierRepository.create(
        {
          legal_name: payload.legal_name.trim(),
          rif,
          address: payload.address ?? null,
          phone: payload.phone ?? null,
          email: payload.email ?? null,
          contact_name: payload.contact_name ?? null,
        },
        client,
      );

      await auditRepository.log(
        {
          userId: user.id,
          action: 'supplier.create',
          entityType: 'supplier',
          entityId: supplier.id,
          diff: { after: supplier },
          ipAddress,
        },
        client,
      );

      return supplier;
    });

    return toPublicSupplier(created);
  } catch (err) {
    if (err.code === '23505' && err.constraint === 'suppliers_rif_key') {
      throw new AppError('RIF ya existe', {
        status: 409,
        code: 'DUPLICATE_RIF',
      });
    }
    throw err;
  }
};

export const update = async (id, payload, user, ipAddress) => {
  const v = validateSupplierUpdatePayload(payload);
  if (!v.valid) {
    throw new AppError(`Datos inválidos: ${fieldsMessage(v.errors)}`, {
      status: 422,
      code: 'VALIDATION_FAILED',
      details: { fields: v.errors },
    });
  }

  try {
    const updated = await withTransaction(async (client) => {
      const existing = await supplierRepository.findById(id, client);
      if (!existing) {
        throw new AppError('Proveedor no encontrado', {
          status: 404,
          code: 'SUPPLIER_NOT_FOUND',
        });
      }
      if (!existing.active) {
        throw new AppError('Proveedor inactivo', {
          status: 409,
          code: 'SUPPLIER_INACTIVE',
        });
      }

      const fields = {};

      if (payload.rif !== undefined) {
        const rif = payload.rif.trim();
        if (rif !== existing.rif) {
          const dup = await supplierRepository.findByRif(rif, id, client);
          if (dup) {
            throw new AppError('RIF ya existe', {
              status: 409,
              code: 'DUPLICATE_RIF',
            });
          }
        }
        fields.rif = rif;
      }

      if (payload.legal_name !== undefined)
        fields.legal_name = payload.legal_name.trim();
      if (payload.address !== undefined) fields.address = payload.address;
      if (payload.phone !== undefined) fields.phone = payload.phone;
      if (payload.email !== undefined) fields.email = payload.email;
      if (payload.contact_name !== undefined)
        fields.contact_name = payload.contact_name;

      const result = await supplierRepository.update(id, fields, client);

      await auditRepository.log(
        {
          userId: user.id,
          action: 'supplier.update',
          entityType: 'supplier',
          entityId: id,
          diff: { before: existing, after: result },
          ipAddress,
        },
        client,
      );

      return result;
    });

    return toPublicSupplier(updated);
  } catch (err) {
    if (err.code === '23505' && err.constraint === 'suppliers_rif_key') {
      throw new AppError('RIF ya existe', {
        status: 409,
        code: 'DUPLICATE_RIF',
      });
    }
    throw err;
  }
};

export const getById = async (id) => {
  const row = await supplierRepository.findById(id);
  if (!row) {
    throw new AppError('Proveedor no encontrado', {
      status: 404,
      code: 'SUPPLIER_NOT_FOUND',
    });
  }
  return toPublicSupplier(row);
};

export const list = async (query) => {
  const page = Math.max(Number.parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(
    Math.max(Number.parseInt(query.limit, 10) || 20, 1),
    100,
  );

  const { data, meta } = await supplierRepository.list({
    active: query.active,
    includeInactive: query.includeInactive,
    search: query.search,
    page,
    limit,
  });

  return {
    data: data.map(toPublicSupplier),
    meta,
  };
};

export const softDelete = async (id, user, ipAddress) => {
  await withTransaction(async (client) => {
    const existing = await supplierRepository.findById(id, client);
    if (!existing) {
      throw new AppError('Proveedor no encontrado', {
        status: 404,
        code: 'SUPPLIER_NOT_FOUND',
      });
    }

    if (!existing.active) return;

    await supplierRepository.softDelete(id, client);

    await auditRepository.log(
      {
        userId: user.id,
        action: 'supplier.delete',
        entityType: 'supplier',
        entityId: id,
        diff: { before: existing },
        ipAddress,
      },
      client,
    );
  });
};

export default { create, update, getById, list, softDelete };
