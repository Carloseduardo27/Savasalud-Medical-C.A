/**
 * @file /src/models/services/product.service.js
 * @description Reglas de dominio de productos. No conoce HTTP.
 */

import { AppError } from '../errors/AppError.js';
import { toPublicProduct } from '../entities/Product.entity.js';
import productRepository from '../repositories/product.repository.js';
import productLockRepository from '../repositories/productLock.repository.js';
import auditRepository from '../repositories/audit.repository.js';
import { withTransaction } from '../../config/db.js';
import {
  validateProductCreatePayload,
  validateProductUpdatePayload,
} from '../validators/product.validator.js';

const fieldsMessage = (errors) =>
  errors.map(({ field, message }) => `${field}: ${message}`).join('; ');

const normalizeBarcode = (barcode) => {
  if (barcode === null || barcode === undefined) return null;
  if (typeof barcode !== 'string') return barcode;
  const trimmed = barcode.trim();
  return trimmed === '' ? null : trimmed;
};

export const create = async (payload, user, ipAddress) => {
  const v = validateProductCreatePayload(payload);
  if (!v.valid) {
    throw new AppError(`Datos inválidos: ${fieldsMessage(v.errors)}`, {
      status: 422,
      code: 'VALIDATION_FAILED',
      details: { fields: v.errors },
    });
  }

  const barcode = normalizeBarcode(payload.barcode);

  try {
    const created = await withTransaction(async (client) => {
      const dupSku = await productRepository.findBySku(
        payload.sku.trim(),
        null,
        client,
      );
      if (dupSku) {
        throw new AppError('SKU ya existe', {
          status: 409,
          code: 'DUPLICATE_SKU',
        });
      }

      if (barcode) {
        const dupBarcode = await productRepository.findByBarcode(
          barcode,
          null,
          client,
        );
        if (dupBarcode) {
          throw new AppError('Barcode ya existe', {
            status: 409,
            code: 'DUPLICATE_BARCODE',
          });
        }
      }

      const product = await productRepository.create(
        {
          sku: payload.sku.trim(),
          barcode,
          name: payload.name.trim(),
          description: payload.description ?? null,
          category: payload.category ?? null,
          base_unit: payload.base_unit.trim(),
          stock_minimo: payload.stock_minimo ?? 0,
          punto_reorden: payload.punto_reorden ?? 0,
        },
        client,
      );

      await auditRepository.log(
        {
          userId: user.id,
          action: 'product.create',
          entityType: 'product',
          entityId: product.id,
          diff: { after: product },
          ipAddress,
        },
        client,
      );

      return product;
    });

    return toPublicProduct(created);
  } catch (err) {
    if (err.code === '23505') {
      if (err.constraint === 'products_sku_key') {
        throw new AppError('SKU ya existe', {
          status: 409,
          code: 'DUPLICATE_SKU',
        });
      }
      if (err.constraint === 'products_barcode_key') {
        throw new AppError('Barcode ya existe', {
          status: 409,
          code: 'DUPLICATE_BARCODE',
        });
      }
    }
    throw err;
  }
};

export const update = async (id, payload, user, ipAddress) => {
  const v = validateProductUpdatePayload(payload);
  if (!v.valid) {
    throw new AppError(`Datos inválidos: ${fieldsMessage(v.errors)}`, {
      status: 422,
      code: 'VALIDATION_FAILED',
      details: { fields: v.errors },
    });
  }

  try {
    const updated = await withTransaction(async (client) => {
      const existing = await productRepository.findById(id, client);
      if (!existing) {
        throw new AppError('Producto no encontrado', {
          status: 404,
          code: 'PRODUCT_NOT_FOUND',
        });
      }
      if (!existing.active) {
        throw new AppError('Producto inactivo', {
          status: 409,
          code: 'PRODUCT_INACTIVE',
        });
      }

      if (Number(existing.version) !== Number(payload.version)) {
        throw new AppError(
          'Producto modificado por otro usuario. Recargá e intentá de nuevo',
          {
            status: 409,
            code: 'CONCURRENT_EDIT',
            details: {
              current_version: Number(existing.version),
              your_version: Number(payload.version),
            },
          },
        );
      }

      const fields = {};

      if (payload.sku !== undefined) {
        const sku = payload.sku.trim();
        if (sku !== existing.sku) {
          const dup = await productRepository.findBySku(sku, id, client);
          if (dup) {
            throw new AppError('SKU ya existe', {
              status: 409,
              code: 'DUPLICATE_SKU',
            });
          }
        }
        fields.sku = sku;
      }

      if (payload.barcode !== undefined) {
        const barcode = normalizeBarcode(payload.barcode);
        if (barcode && barcode !== existing.barcode) {
          const dup = await productRepository.findByBarcode(
            barcode,
            id,
            client,
          );
          if (dup) {
            throw new AppError('Barcode ya existe', {
              status: 409,
              code: 'DUPLICATE_BARCODE',
            });
          }
        }
        fields.barcode = barcode;
      }

      if (payload.name !== undefined) fields.name = payload.name.trim();
      if (payload.description !== undefined)
        fields.description = payload.description;
      if (payload.category !== undefined) fields.category = payload.category;
      if (payload.base_unit !== undefined)
        fields.base_unit = payload.base_unit.trim();
      if (payload.stock_minimo !== undefined)
        fields.stock_minimo = Number(payload.stock_minimo);
      if (payload.punto_reorden !== undefined)
        fields.punto_reorden = Number(payload.punto_reorden);

      const result = await productRepository.updateWithVersion(
        id,
        payload.version,
        fields,
        client,
      );

      if (!result) {
        throw new AppError('Producto modificado por otro usuario', {
          status: 409,
          code: 'CONCURRENT_EDIT',
        });
      }

      await auditRepository.log(
        {
          userId: user.id,
          action: 'product.update',
          entityType: 'product',
          entityId: id,
          diff: { before: existing, after: result },
          ipAddress,
        },
        client,
      );

      return result;
    });

    return toPublicProduct(updated);
  } catch (err) {
    if (err.code === '23505') {
      if (err.constraint === 'products_sku_key') {
        throw new AppError('SKU ya existe', {
          status: 409,
          code: 'DUPLICATE_SKU',
        });
      }
      if (err.constraint === 'products_barcode_key') {
        throw new AppError('Barcode ya existe', {
          status: 409,
          code: 'DUPLICATE_BARCODE',
        });
      }
    }
    throw err;
  }
};

export const getById = async (id) => {
  const row = await productRepository.findById(id);
  if (!row) {
    throw new AppError('Producto no encontrado', {
      status: 404,
      code: 'PRODUCT_NOT_FOUND',
    });
  }
  return toPublicProduct(row);
};

export const list = async (query) => {
  const page = Math.max(Number.parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(
    Math.max(Number.parseInt(query.limit, 10) || 20, 1),
    100,
  );

  const { data, meta } = await productRepository.list({
    category: query.category,
    active: query.active,
    includeInactive: query.includeInactive,
    search: query.search,
    page,
    limit,
  });

  return {
    data: data.map(toPublicProduct),
    meta,
  };
};

export const softDelete = async (id, user, ipAddress) => {
  await withTransaction(async (client) => {
    const existing = await productRepository.findById(id, client);
    if (!existing) {
      throw new AppError('Producto no encontrado', {
        status: 404,
        code: 'PRODUCT_NOT_FOUND',
      });
    }

    if (!existing.active) return;

    const lock = await productLockRepository.findByProductId(id, client);
    if (lock && Number(lock.locked_by) !== Number(user.id)) {
      const lockedAt = new Date(lock.locked_at);
      const expiresAt = new Date(lockedAt.getTime() + 15 * 60 * 1000);
      if (expiresAt > new Date()) {
        throw new AppError('Producto bloqueado por otro usuario', {
          status: 423,
          code: 'PRODUCT_LOCKED',
          details: {
            holder: {
              id: Number(lock.locked_by),
              email: lock.user_email,
              nombre: lock.user_nombre,
            },
            locked_at: lockedAt.toISOString(),
            expires_at: expiresAt.toISOString(),
          },
        });
      }
    }

    await productLockRepository.releaseAll(id, client);
    await productRepository.softDelete(id, client);

    await auditRepository.log(
      {
        userId: user.id,
        action: 'product.delete',
        entityType: 'product',
        entityId: id,
        diff: { before: existing },
        ipAddress,
      },
      client,
    );
  });
};

export const acquireLock = async ({ productId, user, ipAddress }) => {
  const product = await productRepository.findById(productId);
  if (!product) {
    throw new AppError('Producto no encontrado', {
      status: 404,
      code: 'PRODUCT_NOT_FOUND',
    });
  }
  if (!product.active) {
    throw new AppError('Producto inactivo', {
      status: 409,
      code: 'PRODUCT_INACTIVE',
    });
  }

  const result = await productLockRepository.tryAcquire({
    productId,
    userId: user.id,
  });

  if (!result.granted) {
    throw new AppError('Producto bloqueado por otro usuario', {
      status: 423,
      code: 'PRODUCT_LOCKED',
      details: {
        holder: result.holder,
        locked_at: result.locked_at,
        expires_at: result.expires_at,
      },
    });
  }

  await auditRepository.log({
    userId: user.id,
    action: 'product.lock.acquire',
    entityType: 'product',
    entityId: productId,
    ipAddress,
  });

  return {
    granted: true,
    locked_at: result.locked_at,
    expires_at: result.expires_at,
  };
};

export const releaseLock = async ({ productId, user, ipAddress }) => {
  const product = await productRepository.findById(productId);
  if (!product) {
    throw new AppError('Producto no encontrado', {
      status: 404,
      code: 'PRODUCT_NOT_FOUND',
    });
  }

  const result = await productLockRepository.release({
    productId,
    userId: user.id,
  });

  if (result.reason === 'NOT_HOLDER') {
    throw new AppError('No sos el dueño del bloqueo', {
      status: 403,
      code: 'NOT_LOCK_HOLDER',
    });
  }

  if (result.released) {
    await auditRepository.log({
      userId: user.id,
      action: 'product.lock.release',
      entityType: 'product',
      entityId: productId,
      ipAddress,
    });
  }
};

export default {
  create,
  update,
  getById,
  list,
  softDelete,
  acquireLock,
  releaseLock,
};
