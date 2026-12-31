/**
 * @file /src/models/services/stock.service.js
 * @description Reglas de dominio de stock derivado. Solo lectura (regla §4.1).
 */

import { AppError } from '../errors/AppError.js';
import stockRepository from '../repositories/stock.repository.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_TIPOS = [
  'compra',
  'venta',
  'merma',
  'ajuste_positivo',
  'ajuste_negativo',
  'devolucion_cliente',
  'devolucion_proveedor',
];

const toBool = (v) => v === true || v === 'true';
const toInt = (v, def, min, max) => {
  const n = Number.parseInt(v, 10);
  if (Number.isNaN(n)) return def;
  return Math.min(Math.max(n, min), max);
};

export const listBalances = async (query) => {
  const page = toInt(query.page, 1, 1, 1000000);
  const limit = toInt(query.limit, 20, 1, 100);

  const { data, meta } = await stockRepository.listBalances({
    category: query.category,
    warehouse_id: query.warehouse_id,
    search: query.search,
    includeZero: toBool(query.includeZero),
    includeInactive: toBool(query.includeInactive),
    page,
    limit,
  });

  return { data, meta };
};

export const getKardex = async (productId, query) => {
  const product = await stockRepository.findProductById(productId);
  if (!product) {
    throw new AppError('Producto no encontrado', {
      status: 404,
      code: 'PRODUCT_NOT_FOUND',
    });
  }

  if (query.fecha_desde && !DATE_RE.test(query.fecha_desde)) {
    throw new AppError('fecha_desde debe tener formato YYYY-MM-DD', {
      status: 422,
      code: 'VALIDATION_FAILED',
      details: { field: 'fecha_desde' },
    });
  }
  if (query.fecha_hasta && !DATE_RE.test(query.fecha_hasta)) {
    throw new AppError('fecha_hasta debe tener formato YYYY-MM-DD', {
      status: 422,
      code: 'VALIDATION_FAILED',
      details: { field: 'fecha_hasta' },
    });
  }
  if (query.tipo && !VALID_TIPOS.includes(query.tipo)) {
    throw new AppError(`tipo inválido. Valores: ${VALID_TIPOS.join(', ')}`, {
      status: 422,
      code: 'VALIDATION_FAILED',
      details: { field: 'tipo' },
    });
  }

  const page = toInt(query.page, 1, 1, 1000000);
  const limit = toInt(query.limit, 50, 1, 200);

  const { data, meta } = await stockRepository.listMovements({
    productId,
    fecha_desde: query.fecha_desde,
    fecha_hasta: query.fecha_hasta,
    tipo: query.tipo,
    page,
    limit,
  });

  return {
    product: {
      id: Number(product.id),
      sku: product.sku,
      name: product.name,
      base_unit: product.base_unit,
      active: product.active,
    },
    data,
    meta,
  };
};

export const listReorder = async (query) => {
  const data = await stockRepository.listReorder({
    category: query.category,
    warehouse_id: query.warehouse_id,
    search: query.search,
  });

  return { data, meta: { total: data.length } };
};

export default { listBalances, getKardex, listReorder };
