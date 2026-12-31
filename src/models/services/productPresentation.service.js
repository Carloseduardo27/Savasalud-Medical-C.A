/**
 * @file /src/models/services/productPresentation.service.js
 * @description Reglas de dominio de presentaciones de producto.
 */

import { AppError } from '../errors/AppError.js';
import { toPublicPresentation } from '../entities/ProductPresentation.entity.js';
import productRepository from '../repositories/product.repository.js';
import presentationRepository from '../repositories/productPresentation.repository.js';
import auditRepository from '../repositories/audit.repository.js';
import { withTransaction } from '../../config/db.js';
import {
  validatePresentationCreatePayload,
  validatePresentationUpdatePayload,
} from '../validators/productPresentation.validator.js';

const fieldsMessage = (errors) =>
  errors.map(({ field, message }) => `${field}: ${message}`).join('; ');

const assertProductExists = async (productId, client) => {
  const product = await productRepository.findById(productId, client);
  if (!product) {
    throw new AppError('Producto no encontrado', {
      status: 404,
      code: 'PRODUCT_NOT_FOUND',
    });
  }
  return product;
};

export const listByProduct = async (productId) => {
  await assertProductExists(productId);
  const rows = await presentationRepository.findByProductId(productId);
  return rows.map(toPublicPresentation);
};

export const create = async (productId, payload, user, ipAddress) => {
  const v = validatePresentationCreatePayload(payload);
  if (!v.valid) {
    throw new AppError(`Datos inválidos: ${fieldsMessage(v.errors)}`, {
      status: 422,
      code: 'VALIDATION_FAILED',
      details: { fields: v.errors },
    });
  }

  try {
    const created = await withTransaction(async (client) => {
      await assertProductExists(productId, client);

      const name = payload.name.trim();
      const dup = await presentationRepository.findByProductAndName(
        productId,
        name,
        null,
        client,
      );
      if (dup) {
        throw new AppError(
          'Nombre de presentación ya existe en este producto',
          {
            status: 409,
            code: 'DUPLICATE_PRESENTATION_NAME',
          },
        );
      }

      const pres = await presentationRepository.create(
        { productId, name, factor: Number(payload.factor) },
        client,
      );

      await auditRepository.log(
        {
          userId: user.id,
          action: 'presentation.create',
          entityType: 'product_presentation',
          entityId: pres.id,
          diff: { after: pres },
          ipAddress,
        },
        client,
      );

      return pres;
    });

    return toPublicPresentation(created);
  } catch (err) {
    if (err.code === '23505') {
      throw new AppError('Nombre de presentación ya existe en este producto', {
        status: 409,
        code: 'DUPLICATE_PRESENTATION_NAME',
      });
    }
    throw err;
  }
};

export const update = async (
  productId,
  presentationId,
  payload,
  user,
  ipAddress,
) => {
  const v = validatePresentationUpdatePayload(payload);
  if (!v.valid) {
    throw new AppError(`Datos inválidos: ${fieldsMessage(v.errors)}`, {
      status: 422,
      code: 'VALIDATION_FAILED',
      details: { fields: v.errors },
    });
  }

  try {
    const updated = await withTransaction(async (client) => {
      await assertProductExists(productId, client);

      const existing = await presentationRepository.findById(
        presentationId,
        client,
      );
      if (!existing || Number(existing.product_id) !== Number(productId)) {
        throw new AppError('Presentación no encontrada', {
          status: 404,
          code: 'PRESENTATION_NOT_FOUND',
        });
      }

      const fields = {};

      if (payload.name !== undefined) {
        const name = payload.name.trim();
        if (name !== existing.name) {
          const dup = await presentationRepository.findByProductAndName(
            productId,
            name,
            presentationId,
            client,
          );
          if (dup) {
            throw new AppError(
              'Nombre de presentación ya existe en este producto',
              {
                status: 409,
                code: 'DUPLICATE_PRESENTATION_NAME',
              },
            );
          }
        }
        fields.name = name;
      }

      if (payload.factor !== undefined) {
        fields.factor = Number(payload.factor);
      }

      const result = await presentationRepository.update(
        presentationId,
        fields,
        client,
      );

      await auditRepository.log(
        {
          userId: user.id,
          action: 'presentation.update',
          entityType: 'product_presentation',
          entityId: presentationId,
          diff: { before: existing, after: result },
          ipAddress,
        },
        client,
      );

      return result;
    });

    return toPublicPresentation(updated);
  } catch (err) {
    if (err.code === '23505') {
      throw new AppError('Nombre de presentación ya existe en este producto', {
        status: 409,
        code: 'DUPLICATE_PRESENTATION_NAME',
      });
    }
    throw err;
  }
};

export const deleteById = async (
  productId,
  presentationId,
  user,
  ipAddress,
) => {
  await withTransaction(async (client) => {
    await assertProductExists(productId, client);

    const existing = await presentationRepository.findById(
      presentationId,
      client,
    );
    if (!existing || Number(existing.product_id) !== Number(productId)) {
      throw new AppError('Presentación no encontrada', {
        status: 404,
        code: 'PRESENTATION_NOT_FOUND',
      });
    }

    await presentationRepository.deleteById(presentationId, client);

    await auditRepository.log(
      {
        userId: user.id,
        action: 'presentation.delete',
        entityType: 'product_presentation',
        entityId: presentationId,
        diff: { before: existing },
        ipAddress,
      },
      client,
    );
  });
};

export default {
  listByProduct,
  create,
  update,
  deleteById,
};
