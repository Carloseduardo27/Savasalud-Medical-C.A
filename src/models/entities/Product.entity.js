/**
 * @file /src/models/entities/Product.entity.js
 * @description Transforma filas de products en objetos públicos de dominio.
 */

export const toPublicProduct = (row) => {
  if (!row) return null;
  return {
    id: Number(row.id),
    sku: row.sku,
    barcode: row.barcode,
    name: row.name,
    description: row.description,
    category: row.category,
    base_unit: row.base_unit,
    stock_minimo: Number(row.stock_minimo),
    punto_reorden: Number(row.punto_reorden),
    version: Number(row.version),
    active: row.active,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
};

export default { toPublicProduct };
