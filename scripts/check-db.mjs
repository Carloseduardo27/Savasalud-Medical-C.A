// scripts/check-db.mjs
import 'dotenv/config';
import pg from 'pg';

const { Client } = pg;
const client = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

try {
  await client.connect();
  const tablas = await client.query("SELECT COUNT(1)::int AS n FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'");
  const vistas = await client.query("SELECT COUNT(1)::int AS n FROM information_schema.views WHERE table_schema='public'");
  const migraciones = await client.query('SELECT id FROM schema_migrations ORDER BY id');
  const users = await client.query('SELECT COUNT(1)::int AS n FROM users');
  const triggers = await client.query('SELECT tgname FROM pg_trigger WHERE NOT tgisinternal ORDER BY tgname');
  const indices = await client.query("SELECT indexname FROM pg_indexes WHERE schemaname='public' AND indexname IN ('uq_supplier_invoice','idx_stock_lots_fifo','idx_audit_entity')");
  const catalogo = await client.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name IN ('products','product_presentations','suppliers','customers','product_locks') ORDER BY table_name");
  const admins = await client.query('SELECT id, email, nombre, rol, active FROM users ORDER BY id');

  console.log('=== ESTADO BD ===');
  console.log('Tablas base:', tablas.rows[0].n);
  console.log('Vistas:', vistas.rows[0].n);
  console.log('Migraciones:', migraciones.rows.map((x) => x.id).join(', '));
  console.log('Users:', users.rows[0].n);
  console.log('Triggers:', triggers.rows.length, triggers.rows.map((r) => r.tgname).join(', '));
  console.log('Indices:', indices.rows.length + '/3', indices.rows.map((r) => r.indexname).join(', '));
  console.log('Catalogo:', catalogo.rows.length + '/5', catalogo.rows.map((r) => r.table_name).join(', '));
  console.table(admins.rows);
} catch (err) {
  console.error('Error:', err.message);
  process.exit(1);
} finally {
  await client.end().catch(() => {});
}