/**
 * @file /src/models/services/purchase.service.js
 * @description Reglas de dominio de compras: transacción atómica que crea
 * purchase + items + stock_lots (FIFO) + movements + metadata + audit_log.
 * Sin blindaje fiscal (trigger de DB se encarga).
 */

import { AppError } from '../errors/AppError.js';
import { toPublicPurchase } from '../entities/Purchase.entity.js';
import { toPublicPurchaseItem } from '../entities/PurchaseItem.entity.js';
import { toPublicPurchaseMetadata } from '../entities/PurchaseMetadata.entity.js';
import purchaseRepository from '../repositories/purchase.repository.js';
import purchaseItemRepository from '../repositories/purchaseItem.repository.js';
import purchaseMetadataRepository from '../repositories/purchaseMetadata.repository.js';
import stockLotRepository from '../repositories/stockLot.repository.js';
import movementRepository from '../repositories/movement.repository.js';
import productRepository from '../repositories/product.repository.js';
import productPresentationRepository from '../repositories/productPresentation.repository.js';
import auditRepository from '../repositories/audit.repository.js';
import { withTransaction } from '../../config/db.js';
import {
  validateFiscalFields,
  validateItems,
  validateOptionalFields,
} from '../validators/purchase.validator.js';
import {
  validateMetadata,
  normalizeMetadata,
} from '../validators/purchaseMetadata.validator.js';
import { calculateCosts } from './purchase.calculator.js';

const fieldsMessage = (errors) =>
  errors.map(({ field, message }) => `${field}: ${message}`).join('; ');

export const create = async (payload, user, ipAddress) => {
  // 1. Validación fiscal (5 campos obligatorios)
  const fiscalV = validateFiscalFields(payload);
  if (!fiscalV.valid) {
    throw new AppError(
      `FISCAL_VALIDATION_FAILED: ${fieldsMessage(fiscalV.errors)}`,
      {
        status: 422,
        code: 'FISCAL_VALIDATION_FAILED',
        details: { fields: fiscalV.errors },
      },
    );
  }

  // 2. Validación de items
  const itemsV = validateItems(payload.items);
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

  // 3. Validación de campos opcionales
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

  // 4. Validación de metadata
  const metaV = validateMetadata(payload.metadata);
  if (!metaV.valid) {
    throw new AppError(`Metadata inválida: ${fieldsMessage(metaV.errors)}`, {
      status: 422,
      code: 'VALIDATION_FAILED',
      details: { fields: metaV.errors },
    });
  }

  const normalizedMetadata = normalizeMetadata(payload.metadata);

  // 5. Normalizar campos
  const supplierRif = payload.supplier_rif.trim();
  const invoiceNumber = payload.invoice_number.trim();
  const supplierLegalName = payload.supplier_legal_name.trim();
  const controlNumber = payload.control_number.trim();
  const issueDate = payload.issue_date.trim();
  const freightCost =
    payload.freight_cost !== undefined && payload.freight_cost !== null
      ? Number(payload.freight_cost)
      : 0;
  const warehouseId =
    payload.warehouse_id !== undefined && payload.warehouse_id !== null
      ? Number(payload.warehouse_id)
      : 1;
  const currencyCode =
    (payload.currency_code
      ? String(payload.currency_code).trim().toUpperCase()
      : 'VES') || 'VES';
  const exchangeRate =
    payload.exchange_rate !== undefined && payload.exchange_rate !== null
      ? Number(payload.exchange_rate)
      : null;
  const supplierId =
    payload.supplier_id !== undefined && payload.supplier_id !== null
      ? Number(payload.supplier_id)
      : null;

  try {
    const result = await withTransaction(async (client) => {
      // 6. Pre-check duplicado (mejor UX que esperar 23505)
      const existing = await purchaseRepository.findBySupplierInvoice(
        supplierRif,
        invoiceNumber,
        client,
      );
      if (existing) {
        throw new AppError(
          'Ya existe una compra con ese RIF + número de factura',
          {
            status: 409,
            code: 'DUPLICATE_INVOICE',
            details: { existing_purchase_id: Number(existing.id) },
          },
        );
      }

      // 7. Resolver products y presentaciones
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
        const qtyBase = qtyPresentation * factor;
        const unitCost = Number(item.unit_cost);
        const ivaRate =
          item.iva_rate !== undefined && item.iva_rate !== null
            ? Number(item.iva_rate)
            : 0;

        resolvedItems.push({
          product_id: productId,
          presentation_name: presentationName,
          factor,
          qty_presentation: qtyPresentation,
          qty_base: qtyBase,
          unit_cost: unitCost,
          iva_rate: ivaRate,
          lot_code: item.lot_code ? String(item.lot_code).trim() : null,
          expiration_date: item.expiration_date
            ? String(item.expiration_date).trim()
            : null,
        });
      }

      // 8. Calcular costos (Opción B: flete prorrateado por valor)
      const calc = calculateCosts(resolvedItems, freightCost);

      // 9. INSERT purchase
      const purchase = await purchaseRepository.create(
        {
          supplier_id: supplierId,
          supplier_legal_name: supplierLegalName,
          supplier_rif: supplierRif,
          invoice_number: invoiceNumber,
          control_number: controlNumber,
          issue_date: issueDate,
          warehouse_id: warehouseId,
          freight_cost: freightCost,
          subtotal_base: calc.totals.subtotal_base,
          iva_total: calc.totals.iva_total,
          total: calc.totals.total,
          currency_code: currencyCode,
          exchange_rate: exchangeRate,
          status: 'confirmed',
          created_by: user.id,
        },
        client,
      );

      // 10. INSERT items + stock_lots + movements
      const insertedItems = [];
      const insertedLots = [];

      for (let idx = 0; idx < calc.items.length; idx++) {
        const itemCalc = calc.items[idx];
        const resolved = resolvedItems[idx];

        const purchaseItem = await purchaseItemRepository.create(
          {
            purchase_id: purchase.id,
            product_id: resolved.product_id,
            presentation_name: resolved.presentation_name,
            factor: resolved.factor,
            qty_presentation: resolved.qty_presentation,
            qty_base: itemCalc.qty_base,
            unit_cost: itemCalc.unit_cost,
            iva_rate: itemCalc.iva_rate,
            subtotal_base: itemCalc.subtotal_base,
            iva_amount: itemCalc.iva_amount,
            costo_real_unitario: itemCalc.costo_real_unitario,
          },
          client,
        );
        insertedItems.push(purchaseItem);

        const lotCode = resolved.lot_code || `PO-${purchase.id}-${idx + 1}`;

        const lot = await stockLotRepository.createFifoLot(
          {
            productId: resolved.product_id,
            warehouseId,
            lotCode,
            qtyInitial: itemCalc.qty_base,
            qtyRemaining: itemCalc.qty_base,
            unitCostReal: itemCalc.costo_real_unitario,
            expirationDate: resolved.expiration_date,
            purchaseItemId: purchaseItem.id,
          },
          client,
        );
        insertedLots.push(lot);

        await movementRepository.create(
          {
            tipo: 'compra',
            productId: resolved.product_id,
            warehouseId,
            qtyBase: itemCalc.qty_base,
            unitCost: itemCalc.costo_real_unitario,
            totalCost:
              Math.round(
                itemCalc.costo_real_unitario * itemCalc.qty_base * 10000,
              ) / 10000,
            referenceType: 'purchase',
            referenceId: purchase.id,
            lotId: lot.id,
            notes: null,
            createdBy: user.id,
          },
          client,
        );
      }

      // 11. INSERT metadata
      const insertedMetadata = [];
      for (const entry of normalizedMetadata) {
        const meta = await purchaseMetadataRepository.create(
          {
            purchaseId: purchase.id,
            metaKey: entry.key,
            metaValue: entry.value,
            createdBy: user.id,
          },
          client,
        );
        insertedMetadata.push(meta);
      }

      // 12. Audit log
      await auditRepository.log(
        {
          userId: user.id,
          action: 'purchase.create',
          entityType: 'purchase',
          entityId: purchase.id,
          diff: {
            after: {
              purchase,
              items: insertedItems,
              metadata: insertedMetadata,
            },
          },
          ipAddress,
        },
        client,
      );

      return {
        purchase,
        items: insertedItems,
        metadata: insertedMetadata,
        lots: insertedLots,
      };
    });

    return {
      purchase: toPublicPurchase(result.purchase),
      items: result.items.map(toPublicPurchaseItem),
      metadata: result.metadata.map(toPublicPurchaseMetadata),
      lots: result.lots.map((lot) => ({
        id: Number(lot.id),
        product_id: Number(lot.product_id),
        warehouse_id: Number(lot.warehouse_id),
        lot_code: lot.lot_code,
        qty_initial: Number(lot.qty_initial),
        qty_remaining: Number(lot.qty_remaining),
        unit_cost_real: Number(lot.unit_cost_real),
        expiration_date: lot.expiration_date,
      })),
    };
  } catch (err) {
    if (err.code === '23505' && err.constraint === 'uq_supplier_invoice') {
      throw new AppError(
        'Ya existe una compra con ese RIF + número de factura',
        {
          status: 409,
          code: 'DUPLICATE_INVOICE',
        },
      );
    }
    if (err.code === '23503') {
      const detail = err.detail || '';
      if (detail.includes('suppliers')) {
        throw new AppError('Proveedor no encontrado', {
          status: 404,
          code: 'SUPPLIER_NOT_FOUND',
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
  const purchase = await purchaseRepository.findById(id);
  if (!purchase) {
    throw new AppError('Compra no encontrada', {
      status: 404,
      code: 'PURCHASE_NOT_FOUND',
    });
  }
  const items = await purchaseItemRepository.findByPurchaseId(id);
  const metadata = await purchaseMetadataRepository.findByPurchaseId(id);
  return {
    purchase: toPublicPurchase(purchase),
    items: items.map(toPublicPurchaseItem),
    metadata: metadata.map(toPublicPurchaseMetadata),
  };
};

export const list = async (query) => {
  const page = Math.max(Number.parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(
    Math.max(Number.parseInt(query.limit, 10) || 20, 1),
    100,
  );
  const { data, meta } = await purchaseRepository.list({
    supplier_id: query.supplier_id,
    supplier_rif: query.supplier_rif,
    invoice_number: query.invoice_number,
    fecha_desde: query.fecha_desde,
    fecha_hasta: query.fecha_hasta,
    page,
    limit,
  });
  return {
    data: data.map(toPublicPurchase),
    meta,
  };
};

export default { create, getById, list };
