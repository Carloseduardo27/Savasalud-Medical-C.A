/**
 * @file /src/models/entities/ProductPresentation.entity.js
 * @description Transforma filas de product_presentations en objetos públicos.
 */

export const toPublicPresentation = (row) => {
  if (!row) return null;
  return {
    id: Number(row.id),
    product_id: Number(row.product_id),
    name: row.name,
    factor: Number(row.factor),
  };
};

export default { toPublicPresentation };
