// scripts/cleanup-test-users.mjs
import 'dotenv/config';
import pg from 'pg';

const { Client } = pg;
const c = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

try {
  await c.connect();
  const audit = await c.query(
    "DELETE FROM audit_log WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'test-%@test.local')",
  );
  const users = await c.query(
    "DELETE FROM users WHERE email LIKE 'test-%@test.local'",
  );
  console.log('Audit logs borrados:', audit.rowCount);
  console.log('Test users borrados:', users.rowCount);
} catch (err) {
  console.error('Error:', err.message);
  process.exit(1);
} finally {
  await c.end().catch(() => {});
}
