/**
 * @file /src/config/db.js
 * @description Pool singleton de PostgreSQL y helpers query / withTransaction.
 */

import pg from 'pg';
import pino from 'pino';
import env from './env.js';

const { Pool } = pg;
const logger = pino({ level: env.LOG_LEVEL });

export const pool = env.DATABASE_URL
  ? new Pool({
      connectionString: env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
      max: 10,
    })
  : null;

if (pool) {
  pool.on('error', (err) => {
    logger.error(
      { err },
      'Error inesperado en cliente inactivo del pool PostgreSQL',
    );
  });
}

export const query = async (text, params = []) => {
  if (!pool) throw new Error('DATABASE_URL no configurada');
  return pool.query(text, params);
};

export const withTransaction = async (callback) => {
  if (!pool) throw new Error('DATABASE_URL no configurada');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      logger.error({ err: rollbackErr }, 'Error ejecutando ROLLBACK');
    }
    throw err;
  } finally {
    client.release();
  }
};

export default { pool, query, withTransaction };
