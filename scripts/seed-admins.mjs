// scripts/seed-admins.mjs
// Crea o actualiza los 3 administradores definidos en SEED_ADMIN_N_*.
// Uso: npm run seed:admins

import 'dotenv/config';
import bcrypt from 'bcrypt';
import pg from 'pg';

const { Client } = pg;
const BCRYPT_COST = 12;

const databaseUrl = process.env.DATABASE_URL?.trim();
if (!databaseUrl) {
  console.error('[SEED] DATABASE_URL es obligatoria.');
  process.exit(1);
}

const admins = [1, 2, 3]
  .map((i) => ({
    email: process.env[`SEED_ADMIN_${i}_EMAIL`]?.trim().toLowerCase() || '',
    password: process.env[`SEED_ADMIN_${i}_PASSWORD`]?.trim() || '',
    nombre: process.env[`SEED_ADMIN_${i}_NAME`]?.trim() || '',
  }))
  .filter((a) => a.email && a.password && a.nombre);

if (admins.length === 0) {
  console.log('[SEED] No hay SEED_ADMIN_* configurados. Nada que hacer.');
  process.exit(0);
}

const client = new Client({
  connectionString: databaseUrl,
  ssl: { rejectUnauthorized: false },
});

try {
  await client.connect();
  console.log(`[SEED] Conectado. Procesando ${admins.length} admin(s)...`);

  for (const admin of admins) {
    const hash = await bcrypt.hash(admin.password, BCRYPT_COST);
    const existing = await client.query(
      'SELECT id FROM users WHERE email = $1',
      [admin.email],
    );
    if (existing.rowCount > 0) {
      await client.query(
        'UPDATE users SET password_hash = $1, nombre = $2, rol = $3, active = true WHERE email = $4',
        [hash, admin.nombre, 'admin', admin.email],
      );
      console.log(
        `[SEED] ${admin.email} -> actualizado (id=${existing.rows[0].id})`,
      );
    } else {
      const inserted = await client.query(
        'INSERT INTO users (email, password_hash, nombre, rol, active) VALUES ($1, $2, $3, $4, true) RETURNING id',
        [admin.email, hash, admin.nombre, 'admin'],
      );
      console.log(
        `[SEED] ${admin.email} -> creado (id=${inserted.rows[0].id})`,
      );
    }
  }

  console.log('[SEED] Completado.');
  process.exit(0);
} catch (err) {
  console.error('[SEED] Error:', err.message);
  process.exit(1);
} finally {
  await client.end().catch(() => {});
}
