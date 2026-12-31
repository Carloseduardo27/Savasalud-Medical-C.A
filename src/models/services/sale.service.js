/**
 * @file /src/models/services/sale.service.js
 * @description Reglas de dominio de ventas: transacción atómica que consume
 * stock PEPS (FIFO), crea sale + sale_items + movements + audit_log.
 */

import { AppError } from '../errors/AppError.js';
import { toPublicSale } from '../entities/Sale.entity.js';
import { toPublicSaleItem } from '../entities/SaleItem.entity.js';
import saleRepository from '../repositories/sale.repository.js';
import saleItemRepository from '../repositories/saleItem.repository.js';
import movementRepository from '../repositories/movement.repository.js';
import productRepository from '../repositories/product.repository.js';
import productPresentationRepository from '../repositories/productPresentation.repository.js';
import auditRepository from '../repositories/audit.repository.js';
import fifoService from './fifo.service.js';
import { withTransaction } from '../../config/db.js';
import {
  validateSaleItems,
  validateOptionalFields,
} from '../validators/sale.validator.js';

const fieldsMessage = (errors) =>
  errors.map(({ field, message }) => `${field}: ${message}`).join('; ');

const round4 = (n) => Math.round(n * 10000) / 10000;

export const create = async (payload, user, ipAddress) => {
  // 1. Validación de items
  const itemsV = validateSaleItems(payload.items);
  if (!itemsV.valid) {
    throw new AppError(
      `Datos de items inválidos: ${fieldsMessage(itemsV.errors)}`,
      {
        status: 422,
        code: 'VALIDATION_FAILED',
        details: { fields: itemsV.errors },
      },
    );
  }

  // 2. Validación de opcionales
  const optV = validateOptionalFields(payload);
  if (!optV.valid) {
    throw new AppError(
      `Datos opcionales inválidos: ${fieldsMessage(optV.errors)}`,
      {
        status: 422,
        code: 'VALIDATION_FAILED',
        details: { fields: optV.errors },
      },
    );
  }

  // 3. Normalizar opcionales
  const warehouseId =
    payload.warehouse_id !== undefined && payload.warehouse_id !== null
      ? Number(payload.warehouse_id)
      : 1;
  const customerId =
    payload.customer_id !== undefined && payload.customer_id !== null
      ? Number(payload.customer_id)
      : null;
  const discount =
    payload.discount !== undefined && payload.discount !== null
      ? round4(Number(payload.discount))
      : 0;
  const currencyCode =
    (payload.currency_code
      ? String(payload.currency_code).trim().toUpperCase()
      : 'VES') || 'VES';
  const notes =
    payload.notes !== undefined && payload.notes !== null
      ? String(payload.notes)
      : null;

  try {
    const result = await withTransaction(async (client) => {
      // 4. Resolver products, presentations y validar disponibilidad PREVIA
      const resolvedItems = [];
      for (let idx = 0; idx < payload.items.length; idx++) {
        const item = payload.items[idx];
        const productId = Number(item.product_id);

        const product = await productRepository.findById(productId, client);
        if (!product) {
          throw new AppError(`Producto ${productId} no encontrado`, {
            status: 404,
            code: 'PRODUCT_NOT_FOUND',
            details: { product_id: productId, item_index: idx },
          });
        }
        if (!product.active) {
          throw new AppError(`Producto ${productId} está inactivo`, {
            status: 409,
            code: 'PRODUCT_INACTIVE',
            details: { product_id: productId, item_index: idx },
          });
        }

        const presentationName = item.presentation.trim();
        const presentation =
          await productPresentationRepository.findByProductAndName(
            productId,
            presentationName,
            null,
            client,
          );
        if (!presentation) {
          throw new AppError(
            `Presentación "${presentationName}" no encontrada para producto ${productId}`,
            {
              status: 422,
              code: 'PRESENTATION_NOT_FOUND',
              details: {
                product_id: productId,
                presentation: presentationName,
                item_index: idx,
              },
            },
          );
        }

        const qtyPresentation = Number(item.qty_presentation);
        const factor = Number(presentation.factor);
        const qtyBase = round4(qtyPresentation * factor);
        const unitPrice = Number(item.unit_price);
        const subtotal = round4(qtyPresentation * unitPrice);

        resolvedItems.push({
          product_id: productId,
          presentation_name: presentationName,
          factor,
          qty_presentation: qtyPresentation,
          qty_base: qtyBase,
          unit_price: unitPrice,
          subtotal,
        });
      }

      // 5. Consumir FIFO por cada item
      const consumedByItem = [];
      let costoPepsTotal = 0;

      for (let idx = 0; idx < resolvedItems.length; idx++) {
        const r = resolvedItems[idx];
        const consumed = await fifoService.consumeFifo(
          {
            productId: r.product_id,
            warehouseId,
            qtyNeeded: r.qty_base,
          },
          client,
        );
        consumedByItem.push({
          ...r,
          costo_peps: consumed.costoPepsTotal,
          consumptions: consumed.consumptions,
        });
        costoPepsTotal = round4(costoPepsTotal + consumed.costoPepsTotal);
      }

      // 6. Calcular totales de la venta
      const subtotal = round4(
        consumedByItem.reduce((s, it) => s + it.subtotal, 0),
      );
      const total = round4(Math.max(subtotal - discount, 0));
      const margen = round4(total - costoPepsTotal);

      // 7. INSERT sale
      const sale = await saleRepository.create(
        {
          customer_id: customerId,
          warehouse_id: warehouseId,
          subtotal,
          discount,
          total,
          costo_peps_total: costoPepsTotal,
          margen,
          currency_code: currencyCode,
          notes,
          created_by: user.id,
        },
        client,
      );

      // 8. INSERT sale_items + movements por cada consumo de lote
      const insertedItems = [];
      for (const it of consumedByItem) {
        const saleItem = await saleItemRepository.create(
          {
            sale_id: sale.id,
            product_id: it.product_id,
            presentation_name: it.presentation_name,
            factor: it.factor,
            qty_presentation: it.qty_presentation,
            qty_base: it.qty_base,
            unit_price: it.unit_price,
            subtotal: it.subtotal,
            costo_peps: it.costo_peps,
          },
          client,
        );
        insertedItems.push(saleItem);

        for (const c of it.consumptions) {
          await movementRepository.create(
            {
              tipo: 'venta',
              productId: it.product_id,
              warehouseId,
              qtyBase: c.qty_taken,
              unitCost: c.unit_cost_real,
              totalCost: round4(c.qty_taken * c.unit_cost_real),
              referenceType: 'sale',
              referenceId: sale.id,
              lotId: c.lot_id,
              notes: null,
              createdBy: user.id,
            },
            client,
          );
        }
      }

      // 9. Audit log
      await auditRepository.log(
        {
          userId: user.id,
          action: 'sale.create',
          entityType: 'sale',
          entityId: sale.id,
          diff: {
            after: {
              sale,
              items: insertedItems,
            },
          },
          ipAddress,
        },
        client,
      );

      return { sale, items: insertedItems };
    });

    return {
      sale: toPublicSale(result.sale),
      items: result.items.map(toPublicSaleItem),
    };
  } catch (err) {
    if (err.code === '23503') {
      const detail = err.detail || '';
      if (detail.includes('customers')) {
        throw new AppError('Cliente no encontrado', {
          status: 404,
          code: 'CUSTOMER_NOT_FOUND',
        });
      }
      if (detail.includes('warehouses')) {
        throw new AppError('Almacén no encontrado', {
          status: 404,
          code: 'WAREHOUSE_NOT_FOUND',
        });
      }
    }
    throw err;
  }
};

export const getById = async (id) => {
  const sale = await saleRepository.findById(id);
  if (!sale) {
    throw new AppError('Venta no encontrada', {
      status: 404,
      code: 'SALE_NOT_FOUND',
    });
  }
  const items = await saleItemRepository.findBySaleId(id);
  return {
    sale: toPublicSale(sale),
    items: items.map(toPublicSaleItem),
  };
};

export const list = async (query) => {
  const page = Math.max(Number.parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(
    Math.max(Number.parseInt(query.limit, 10) || 20, 1),
    100,
  );
  const { data, meta } = await saleRepository.list({
    customer_id: query.customer_id,
    fecha_desde: query.fecha_desde,
    fecha_hasta: query.fecha_hasta,
    page,
    limit,
  });
  return {
    data: data.map(toPublicSale),
    meta,
  };
};

export default { create, getById, list };
