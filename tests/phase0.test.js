/**
 * @file /tests/phase0.test.js
 * @description Pruebas básicas de infraestructura para la Fase 0 (sin lógica de negocio).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { loadEnv } from '../src/config/env.js';
import healthView from '../src/views/json/health.view.js';

test('loadEnv falla rápido cuando faltan DATABASE_URL o SESSION_SECRET en producción', () => {
  assert.throws(
    () => loadEnv({ NODE_ENV: 'production' }),
    /Faltan variables de entorno obligatorias/
  );
});

test('healthView.ok() retorna formato esperado', () => {
  const payload = healthView.ok();
  assert.equal(payload.status, 'ok');
  assert.equal(payload.database, 'connected');
  assert.equal(payload.version, '0.1.0');
  assert.ok(typeof payload.timestamp === 'string');
});

test('healthView.degraded() retorna formato esperado', () => {
  const payload = healthView.degraded();
  assert.deepEqual(payload, {
    status: 'degraded',
    database: 'disconnected',
  });
});

test('existen las 4 migraciones SQL numeradas en orden', async () => {
  const migrationsDir = path.resolve(process.cwd(), 'src/migrations');
  const files = (await fs.readdir(migrationsDir))
    .filter((f) => f.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b));

  assert.deepEqual(files, [
    '001_init.sql',
    '002_fiscal_columns.sql',
    '003_metadata.sql',
    '004_fifo_lots.sql',
  ]);
});
