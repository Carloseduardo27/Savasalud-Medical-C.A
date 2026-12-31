/**
 * @file /src/models/repositories/productLock.repository.js
 * @description Persistencia de locks de edición concurrente de productos.
 */

import { withTransaction, query as poolQuery } from '../../config/db.js';

const LOCK_TTL_MINUTES = 15;
const LOCK_TTL_MS = LOCK_TTL_MINUTES * 60 * 1000;

/**
 * Intenta adquirir el lock de un producto.
 * - Si no hay lock: lo crea y devuelve granted=true
 * - Si el lock está expirado (>15 min): lo toma y devuelve granted=true
 * - Si el lock es del mismo usuario: lo refresca y devuelve granted=true
 * - Si el lock es de otro usuario y NO expiró: devuelve granted=false con info del holder
 */
export const tryAcquire = async ({ productId, userId }) => {
  return await withTransaction(async (client) => {
    const { rows } = await client.query(
      'SELECT locked_by, locked_at FROM product_locks WHERE product_id = $1 FOR UPDATE',
      [productId],
    );

    if (rows.length > 0) {
      const existing = rows[0];
      const existingUserId = Number(existing.locked_by);
      const lockedAt = new Date(existing.locked_at);
      const expiresAt = new Date(lockedAt.getTime() + LOCK_TTL_MS);
      const isExpired = expiresAt < new Date();
      const isSameUser = existingUserId === Number(userId);

      if (!isExpired && !isSameUser) {
        const { rows: userRows } = await client.query(
          'SELECT id, email, nombre FROM users WHERE id = $1',
          [existingUserId],
        );
        return {
          granted: false,
          holder: userRows[0]
            ? {
                id: Number(userRows[0].id),
                email: userRows[0].email,
                nombre: userRows[0].nombre,
              }
            : null,
          locked_at: lockedAt.toISOString(),
          expires_at: expiresAt.toISOString(),
        };
      }

      // Refresh (same user or expired)
      await client.query(
        'UPDATE product_locks SET locked_by = $1, locked_at = NOW() WHERE product_id = $2',
        [userId, productId],
      );
      const now = new Date();
      return {
        granted: true,
        locked_at: now.toISOString(),
        expires_at: new Date(now.getTime() + LOCK_TTL_MS).toISOString(),
      };
    }

    await client.query(
      'INSERT INTO product_locks (product_id, locked_by, locked_at) VALUES ($1, $2, NOW())',
      [productId, userId],
    );
    const now = new Date();
    return {
      granted: true,
      locked_at: now.toISOString(),
      expires_at: new Date(now.getTime() + LOCK_TTL_MS).toISOString(),
    };
  });
};

export const release = async ({ productId, userId }) => {
  return await withTransaction(async (client) => {
    const { rows } = await client.query(
      'SELECT locked_by FROM product_locks WHERE product_id = $1 FOR UPDATE',
      [productId],
    );

    if (rows.length === 0) {
      return { released: false, reason: 'NOT_LOCKED' };
    }

    if (Number(rows[0].locked_by) !== Number(userId)) {
      return { released: false, reason: 'NOT_HOLDER' };
    }

    await client.query('DELETE FROM product_locks WHERE product_id = $1', [
      productId,
    ]);
    return { released: true };
  });
};

export const releaseAll = async (productId, client = null) => {
  const exec = (c, text, params) =>
    c ? c.query(text, params) : poolQuery(text, params);
  const { rowCount } = await exec(
    client,
    'DELETE FROM product_locks WHERE product_id = $1',
    [productId],
  );
  return rowCount;
};

export const findByProductId = async (productId, client = null) => {
  const exec = (c, text, params) =>
    c ? c.query(text, params) : poolQuery(text, params);
  const { rows } = await exec(
    client,
    `SELECT pl.product_id, pl.locked_by, pl.locked_at,
            u.email AS user_email, u.nombre AS user_nombre
     FROM product_locks pl
     JOIN users u ON u.id = pl.locked_by
     WHERE pl.product_id = $1
     LIMIT 1`,
    [productId],
  );
  return rows[0] || null;
};

export default {
  tryAcquire,
  release,
  releaseAll,
  findByProductId,
};
