/**
 * @file /src/models/services/customer.service.js
 * @description Reglas de dominio de clientes. No conoce HTTP.
 */

import { AppError } from '../errors/AppError.js';
import { toPublicCustomer } from '../entities/Customer.entity.js';
import customerRepository from '../repositories/customer.repository.js';
import auditRepository from '../repositories/audit.repository.js';
import { withTransaction } from '../../config/db.js';
import {
  validateCustomerCreatePayload,
  validateCustomerUpdatePayload,
} from '../validators/customer.validator.js';

const fieldsMessage = (errors) =>
  errors.map(({ field, message }) => `${field}: ${message}`).join('; ');

const normalizeRif = (rif) => {
  if (rif === null || rif === undefined) return null;
  if (typeof rif !== 'string') return rif;
  const trimmed = rif.trim();
  return trimmed === '' ? null : trimmed;
};

export const create = async (payload, user, ipAddress) => {
  const v = validateCustomerCreatePayload(payload);
  if (!v.valid) {
    throw new AppError(`Datos inválidos: ${fieldsMessage(v.errors)}`, {
      status: 422,
      code: 'VALIDATION_FAILED',
      details: { fields: v.errors },
    });
  }

  const rif = normalizeRif(payload.rif);

  const created = await withTransaction(async (client) => {
    const customer = await customerRepository.create(
      {
        name: payload.name.trim(),
        rif,
        phone: payload.phone ?? null,
        email: payload.email ?? null,
        address: payload.address ?? null,
      },
      client,
    );

    await auditRepository.log(
      {
        userId: user.id,
        action: 'customer.create',
        entityType: 'customer',
        entityId: customer.id,
        diff: { after: customer },
        ipAddress,
      },
      client,
    );

    return customer;
  });

  return toPublicCustomer(created);
};

export const update = async (id, payload, user, ipAddress) => {
  const v = validateCustomerUpdatePayload(payload);
  if (!v.valid) {
    throw new AppError(`Datos inválidos: ${fieldsMessage(v.errors)}`, {
      status: 422,
      code: 'VALIDATION_FAILED',
      details: { fields: v.errors },
    });
  }

  const updated = await withTransaction(async (client) => {
    const existing = await customerRepository.findById(id, client);
    if (!existing) {
      throw new AppError('Cliente no encontrado', {
        status: 404,
        code: 'CUSTOMER_NOT_FOUND',
      });
    }
    if (!existing.active) {
      throw new AppError('Cliente inactivo', {
        status: 409,
        code: 'CUSTOMER_INACTIVE',
      });
    }

    const fields = {};

    if (payload.rif !== undefined) {
      fields.rif = normalizeRif(payload.rif);
    }
    if (payload.name !== undefined) fields.name = payload.name.trim();
    if (payload.phone !== undefined) fields.phone = payload.phone;
    if (payload.email !== undefined) fields.email = payload.email;
    if (payload.address !== undefined) fields.address = payload.address;

    const result = await customerRepository.update(id, fields, client);

    await auditRepository.log(
      {
        userId: user.id,
        action: 'customer.update',
        entityType: 'customer',
        entityId: id,
        diff: { before: existing, after: result },
        ipAddress,
      },
      client,
    );

    return result;
  });

  return toPublicCustomer(updated);
};

export const getById = async (id) => {
  const row = await customerRepository.findById(id);
  if (!row) {
    throw new AppError('Cliente no encontrado', {
      status: 404,
      code: 'CUSTOMER_NOT_FOUND',
    });
  }
  return toPublicCustomer(row);
};

export const list = async (query) => {
  const page = Math.max(Number.parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(
    Math.max(Number.parseInt(query.limit, 10) || 20, 1),
    100,
  );

  const { data, meta } = await customerRepository.list({
    active: query.active,
    includeInactive: query.includeInactive,
    search: query.search,
    page,
    limit,
  });

  return {
    data: data.map(toPublicCustomer),
    meta,
  };
};

export const softDelete = async (id, user, ipAddress) => {
  await withTransaction(async (client) => {
    const existing = await customerRepository.findById(id, client);
    if (!existing) {
      throw new AppError('Cliente no encontrado', {
        status: 404,
        code: 'CUSTOMER_NOT_FOUND',
      });
    }

    if (!existing.active) return;

    await customerRepository.softDelete(id, client);

    await auditRepository.log(
      {
        userId: user.id,
        action: 'customer.delete',
        entityType: 'customer',
        entityId: id,
        diff: { before: existing },
        ipAddress,
      },
      client,
    );
  });
};

export default { create, update, getById, list, softDelete };
