/**
 * @file /scripts/reset-transactions.mjs
 * @description Borra SOLO tablas transaccionales manteniendo catálogo,
 * usuarios, warehouses, sessions y audit_log intactos.
 *
 * Uso:
 *   node scripts/reset-transactions.mjs              # interactivo
 *   node scripts/reset-transactions.mjs --yes        # sin confirmación
 *   node scripts/reset-transactions.mjs --dry-run    # solo muestra qué borraría
 *   node scripts/reset-transactions.mjs --no-restart # no reinicia secuencias
 *   node scripts/reset-transactions.mjs --mark-audit # agrega entrada al audit_log
 */

import 'dotenv/config';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import pg from 'pg';

const { Client } = pg;

// Orden importante: hijos primero, luego padres (para TRUNCATE sin CASCADE)
const TRANSACTIONAL_TABLES = [
  'movements',
  'stock_lots',
  'purchase_metadata',
  'purchase_items',
  'purchases',
  'sale_items',
  'sales',
  'returns_customer',
  'returns_supplier',
  'losses',
  'adjustments',
  'count_items',
  'counts',
];

const CATALOG_TABLES = [
  'users',
  'sessions',
  'password_reset_tokens',
  'warehouses',
  'products',
  'product_presentations',
  'suppliers',
  'customers',
  'audit_log',
  'product_locks',
  'push_subscriptions',
  'schema_migrations',
];

const args = process.argv.slice(2);
const isYes = args.includes('--yes') || args.includes('-y');
const isDryRun = args.includes('--dry-run');
const noRestart = args.includes('--no-restart');
const markAudit = args.includes('--mark-audit');

const databaseUrl = process.env.DATABASE_URL?.trim();
if (!databaseUrl) {
  console.error('[RESET] DATABASE_URL no configurada en .env');
  process.exit(1);
}

const client = new Client({
  connectionString: databaseUrl,
  ssl: { rejectUnauthorized: false },
});

async function countRows(table) {
  try {
    const { rows } = await client.query(
      `SELECT COUNT(*)::int AS n FROM ${table}`,
    );
    return rows[0].n;
  } catch {
    return -1; // tabla no existe (ej: counts si Fase 3 no corrió)
  }
}

async function confirm(question) {
  if (isYes) return true;
  const rl = readline.createInterface({ input, output });
  try {
    const answer = await rl.question(question);
    return /^[yY]\w*$/.test(answer.trim());
  } finally {
    rl.close();
  }
}

try {
  await client.connect();
  console.log('[RESET] Conectado a PostgreSQL.');
  console.log(
    `[RESET] Modo: ${isDryRun ? 'DRY-RUN (no borra)' : isYes ? 'AUTO-YES' : 'INTERACTIVO'}`,
  );
  console.log(
    `[RESET] Secuencias: ${noRestart ? 'PRESERVAR (IDs continúan)' : 'REINICIAR (IDs desde 1)'}\n`,
  );

  // --- Pre-counts ---
  console.log('=== Registros actuales (transaccionales) ===');
  const beforeCounts = {};
  let totalRows = 0;
  for (const table of TRANSACTIONAL_TABLES) {
    const n = await countRows(table);
    beforeCounts[table] = n;
    if (n > 0) totalRows += n;
    console.log(
      `  ${table.padEnd(22)} ${n < 0 ? '(no existe)' : String(n).padStart(8)}`,
    );
  }
  console.log(`  ${'TOTAL'.padEnd(22)} ${String(totalRows).padStart(8)}\n`);

  if (totalRows === 0) {
    console.log(
      '[RESET] Nada que borrar. La BD ya está limpia de transacciones.',
    );
    process.exit(0);
  }

  if (isDryRun) {
    console.log('[RESET] --dry-run: no se borró nada.');
    process.exit(0);
  }

  const ok = await confirm(
    `\n¿Confirmas borrar ${totalRows} registros transaccionales?\n  El catálogo (products/suppliers/customers/users) y audit_log NO se tocan.\n  Escribe "y" para continuar: `,
  );
  if (!ok) {
    console.log('[RESET] Cancelado. Nada modificado.');
    process.exit(0);
  }

  // --- TRUNCATE ---
  console.log('\n[RESET] Ejecutando TRUNCATE...');
  const existingTables = TRANSACTIONAL_TABLES.filter(
    (t) => beforeCounts[t] >= 0,
  );
  const truncateOpts = noRestart ? '' : ' RESTART IDENTITY';
  try {
    await client.query('BEGIN');
    await client.query(
      `TRUNCATE TABLE ${existingTables.join(', ')}${truncateOpts}`,
    );
    if (markAudit) {
      await client.query(
        `INSERT INTO audit_log (user_id, action, entity_type, entity_id, diff)
         SELECT id, 'system.transactions_reset', 'system', 0,
                jsonb_build_object('reset_at', NOW()::text, 'tables', $1::text[])
         FROM users WHERE rol = 'admin' ORDER BY id ASC LIMIT 1`,
        [existingTables],
      );
    }
    await client.query('COMMIT');
    console.log('[RESET] TRUNCATE completado.');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[RESET] Error en TRUNCATE:', err.message);
    process.exit(1);
  }

  // --- Post-verificación ---
  console.log('\n=== Verificación post-reset ===');
  let allZero = true;
  for (const table of existingTables) {
    const n = await countRows(table);
    if (n !== 0) allZero = false;
    console.log(
      `  ${table.padEnd(22)} ${String(n).padStart(8)}${n !== 0 ? '  ⚠️' : ''}`,
    );
  }
  console.log(allZero ? '  ✅ Todas en 0' : '  ❌ Algo quedó con datos');

  console.log('\n=== Catálogo + auditoría (deben permanecer) ===');
  for (const table of CATALOG_TABLES) {
    const n = await countRows(table);
    console.log(
      `  ${table.padEnd(22)} ${n < 0 ? '(no existe)' : String(n).padStart(8)}`,
    );
  }

  // --- Nota sobre audit_log ---
  console.log('\n📌 Nota sobre audit_log:');
  console.log(
    '   El historial previo se conserva. Los registros anteriores referencian',
  );
  console.log(
    '   purchases/sales que ya no existen (entity_id apunta a IDs borrados).',
  );
  console.log(
    '   Es normal en un log append-only. Filtrá por `fecha_desde = hoy` en el',
  );
  console.log('   endpoint /api/audit si querés ver solo los eventos nuevos.');
  if (!noRestart) {
    console.log(
      '   ⚠️ Como se reiniciaron secuencias, los nuevos IDs empezarán en 1.',
    );
    console.log(
      '   Un "purchase #1" viejo y uno nuevo coexistirán en audit_log — distinguilos por created_at.',
    );
  }
  console.log('\n[RESET] Completado.');
  process.exit(0);
} catch (err) {
  console.error('[RESET] Error fatal:', err.message);
  process.exit(1);
} finally {
  await client.end().catch(() => {});
}
