// scripts/check-tables.mjs
// Lista las tablas y vistas del schema public. Uso: node scripts/check-tables.mjs

import 'dotenv/config';
import pg from 'pg';

const { Client } = pg;

const databaseUrl = process.env.DATABASE_URL?.trim();
if (!databaseUrl) {
  console.error('DATABASE_URL no configurada en .env');
  process.exit(1);
}

const client = new Client({
  connectionString: databaseUrl,
  ssl: { rejectUnauthorized: false },
});

try {
  await client.connect();

  const { rows: tables } = await client.query(
    `SELECT table_name FROM information_schema.tables
     WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
     ORDER BY table_name`,
  );

  const { rows: views } = await client.query(
    `SELECT table_name FROM information_schema.views
     WHERE table_schema = 'public'
     ORDER BY table_name`,
  );

  console.log(`Tablas: ${tables.length}`);
  console.log(tables.map((r) => r.table_name).join(', ') || '(ninguna)');
  console.log('');
  console.log(`Vistas: ${views.length}`);
  console.log(views.map((r) => r.table_name).join(', ') || '(ninguna)');
  console.log('');

  const { rows: migs } = await client
    .query('SELECT id, applied_at FROM schema_migrations ORDER BY id')
    .catch(() => ({ rows: [] }));

  if (migs.length > 0) {
    console.log(`Migraciones aplicadas (${migs.length}):`);
    for (const m of migs) {
      console.log(`  - ${m.id}  (${m.applied_at.toISOString()})`);
    }
  } else {
    console.log(
      'Migraciones aplicadas: (ninguna o tabla schema_migrations no existe)',
    );
  }
} catch (err) {
  console.error('Error:', err.message);
  process.exit(1);
} finally {
  await client.end().catch(() => {});
}
