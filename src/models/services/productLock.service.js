/**
 * @file /src/models/services/productLock.service.js
 * @description Gestión de bloqueos de edición simultánea sobre productos (TTL 15 minutos).
 */

import { AppError } from '../errors/AppError.js';
import { toProductLock } from '../entities/Product.entity.js';
import productRepository from '../repositories/product.repository.js';
import productLockRepository from '../repositories/productLock.repository.js';
import auditRepository from '../repositories/audit.repository.js';
import { withTransaction } from '../../config/db.js';

const parseId = (raw, label = 'id') => {
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) {
    throw new AppError(`Identificador inválido: ${label}`, {
      status: 400,
      code: 'INVALID_ID',
    });
  }
  return n;
};

/**
 * Verifica que el producto no tenga un bloqueo vigente de otro usuario.
 * Usado por operaciones de mutación en products y presentations.
 */
export const assertNoForeignLock = async (productId, userId, client = null) => {
  const activeLock = await productLockRepository.findActiveByProductId(productId, client);
  if (activeLock && Number(activeLock.locked_by) !== Number(userId)) {
    throw new AppError(
      `El producto está siendo editado por ${activeLock.locked_by_name || 'otro usuario'}`,
      {
        status: 423,
        code: 'PRODUCT_LOCKED',
        details: {
          lock: toProductLock(activeLock),
        },
      },
    );
  }
  return activeLock;
};

export const getStatus = async ({ productId }) => {
  const pid = parseId(productId, 'product_id');
  const product = await productRepository.findById(pid, { includeInactive: true });
  if (!product) {
    throw new AppError('Producto no encontrado', {
      status: 404,
      code: 'PRODUCT_NOT_FOUND',
    });
  }

  const activeLock = await productLockRepository.findActiveByProductId(pid);
  return {
    locked: Boolean(activeLock),
    lock: toProductLock(activeLock),
  };
};

export const acquireLock = async ({ productId, userId, ipAddress = null }) => {
  const pid = parseId(productId, 'product_id');

  return await withTransaction(async (client) => {
    const product = await productRepository.findById(pid, { includeInactive: true }, client);
    if (!product) {
      throw new AppError('Producto no encontrado', {
        status: 404,
        code: 'PRODUCT_NOT_FOUND',
      });
    }

    const acquired = await productLockRepository.acquireOrRefresh(pid, userId, client);
    if (!acquired) {
      const current = await productLockRepository.findActiveByProductId(pid, client);
      throw new AppError(
        `El producto está bloqueado por ${current?.locked_by_name || 'otro usuario'}`,
        {
          status: 423,
          code: 'PRODUCT_LOCKED',
          details: {
            lock: toProductLock(current),
          },
        },
      );
    }

    const fullLock = await productLockRepository.findActiveByProductId(pid, client);

    await auditRepository.log(
      {
        userId,
        action: 'acquire_product_lock',
        entityType: 'product',
        entityId: pid,
        diff: { expires_at: fullLock?.expires_at ?? acquired.expires_at },
        ipAddress,
      },
      client,
    );

    return toProductLock(fullLock || acquired);
  });
};

export const releaseLock = async ({ productId, userId, force = false, ipAddress = null }) => {
  const pid = parseId(productId, 'product_id');

  return await withTransaction(async (client) => {
    const product = await productRepository.findById(pid, { includeInactive: true }, client);
    if (!product) {
      throw new AppError('Producto no encontrado', {
        status: 404,
        code: 'PRODUCT_NOT_FOUND',
      });
    }

    const activeLock = await productLockRepository.findActiveByProductId(pid, client);
    if (!activeLock) {
      await productLockRepository.purgeExpired(pid, client);
      return { released: true, product_id: pid };
    }

    if (!force && Number(activeLock.locked_by) !== Number(userId)) {
      throw new AppError(
        `Solo ${activeLock.locked_by_name || 'el propietario del bloqueo'} puede liberar este bloqueo vigente`,
        {
          status: 423,
          code: 'PRODUCT_LOCKED',
          details: {
            lock: toProductLock(activeLock),
          },
        },
      );
    }

    if (force) {
      await productLockRepository.forceRelease(pid, client);
    } else {
      await productLockRepository.releaseByOwner(pid, userId, client);
    }

    await auditRepository.log(
      {
        userId,
        action: force ? 'force_release_product_lock' : 'release_product_lock',
        entityType: 'product',
        entityId: pid,
        diff: { previous_locked_by: Number(activeLock.locked_by) },
        ipAddress,
      },
      client,
    );

    return { released: true, product_id: pid };
  });
};

export default {
  assertNoForeignLock,
  getStatus,
  acquireLock,
  releaseLock,
};
