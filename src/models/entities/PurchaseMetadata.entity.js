/**
 * @file /src/models/entities/PurchaseMetadata.entity.js
 * @description Transforma filas de purchase_metadata en objetos públicos.
 */

export const toPublicPurchaseMetadata = (row) => {
  if (!row) return null;
  return {
    id: Number(row.id),
    purchase_id: Number(row.purchase_id),
    meta_key: row.meta_key,
    meta_value: row.meta_value,
    created_at: row.created_at,
    created_by: Number(row.created_by),
  };
};

export default { toPublicPurchaseMetadata };
