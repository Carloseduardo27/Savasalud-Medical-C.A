/**
 * @file /src/models/repositories/purchaseMetadata.repository.js
 * @description Persistencia de metadatos de compra (clave-valor).
 */

import { query as poolQuery } from '../../config/db.js';

const exec = (client, text, params) =>
  client ? client.query(text, params) : poolQuery(text, params);

export const create = async (
  { purchaseId, metaKey, metaValue, createdBy },
  client = null,
) => {
  const { rows } = await exec(
    client,
    `INSERT INTO purchase_metadata (purchase_id, meta_key, meta_value, created_by)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [purchaseId, metaKey, metaValue, createdBy],
  );
  return rows[0];
};

export const findByPurchaseId = async (purchaseId, client = null) => {
  const { rows } = await exec(
    client,
    'SELECT * FROM purchase_metadata WHERE purchase_id = $1 ORDER BY id ASC',
    [purchaseId],
  );
  return rows;
};

export default { create, findByPurchaseId };
