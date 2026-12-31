/**
 * @file /src/migrations/migrate.js
 * @description Runner idempotente de migraciones SQL.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config();

const { Client } = pg;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const runMigrations = async () => {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    console.error('[MIGRATE] Error: DATABASE_URL es obligatoria.');
    process.exit(1);
  }

  const client = new Client({
    connectionString: databaseUrl,
    ssl: { rejectUnauthorized: false },
  });

  try {
    await client.connect();
    console.log('[MIGRATE] Conectado a PostgreSQL.');

    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id         VARCHAR(255) PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const entries = await fs.readdir(__dirname);
    const sqlFiles = entries
      .filter((file) => file.endsWith('.sql'))
      .sort((a, b) => a.localeCompare(b));

    if (sqlFiles.length === 0) {
      console.log('[MIGRATE] No se encontraron archivos .sql.');
      return;
    }

    const { rows: appliedRows } = await client.query(
      'SELECT id FROM schema_migrations',
    );
    const appliedSet = new Set(appliedRows.map((row) => row.id));

    for (const fileName of sqlFiles) {
      if (appliedSet.has(fileName)) {
        console.log(`[MIGRATE] [SALTADA] ${fileName} (ya aplicada)`);
        continue;
      }

      const filePath = path.join(__dirname, fileName);
      const sqlContent = await fs.readFile(filePath, 'utf8');

      console.log(`[MIGRATE] [APLICANDO] ${fileName}...`);
      try {
        await client.query('BEGIN');
        await client.query(sqlContent);
        await client.query('INSERT INTO schema_migrations (id) VALUES ($1)', [
          fileName,
        ]);
        await client.query('COMMIT');
        console.log(`[MIGRATE] [APLICADA] ${fileName}`);
      } catch (err) {
        await client.query('ROLLBACK');
        console.error(`[MIGRATE] [ERROR] Falló ${fileName}:`, err.message);
        process.exitCode = 1;
        return;
      }
    }

    console.log('[MIGRATE] Proceso de migraciones finalizado.');
  } catch (err) {
    console.error('[MIGRATE] Error fatal:', err.message);
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => {});
  }
};

runMigrations();
