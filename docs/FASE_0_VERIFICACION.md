# Fase 0 — Fundaciones: Guía de Instalación, Despliegue y Verificación

Esta guía documenta cómo levantar el proyecto en local, desplegarlo en Render (Web Service + PostgreSQL), aplicar las migraciones SQL y verificar los 5 criterios de aceptación de la Fase 0.

---

## 1. Levantar el proyecto en local

### Requisitos previos
- Node.js **>= 20.0.0** (`node -v`)
- PostgreSQL **15+** corriendo en local o acceso a una instancia PostgreSQL de Render

### Pasos
```bash
# 1. Instalar dependencias
npm install

# 2. Crear archivo de variables de entorno local
cp .env.example .env

# 3. Editar .env con tus valores reales:
#    - DATABASE_URL=postgresql://usuario:password@localhost:5432/inventario_db
#    - SESSION_SECRET=<string-aleatorio-de-al-menos-64-caracteres>
#    - NODE_ENV=development
#    - PORT=3000

# 4. Aplicar las 4 migraciones SQL en orden
npm run migrate

# 5. Levantar el servidor en modo desarrollo (con nodemon)
npm run dev
```

Si la base de datos responde y las variables obligatorias están presentes, verás en consola:
- `Database connected`
- `Server running on port 3000`

---

## 2. Despliegue en Render (paso a paso)

### Paso A: Crear la base de datos PostgreSQL en Render
1. Entra al dashboard de **Render** → **New +** → **PostgreSQL**.
2. Configura:
   - **Name**: `inventario-fiscal-db`
   - **PostgreSQL Version**: `15` (o superior)
   - **Region**: la más cercana (por ejemplo, Ohio / Virginia / Oregon)
3. Crea la instancia y copia el **Internal Database URL** (para el Web Service) y el **External Database URL** (para conectarte desde DBeaver o pgAdmin).

### Paso B: Crear el Web Service en Render
1. En Render → **New +** → **Web Service** y conecta tu repositorio de GitHub.
2. Configura:
   - **Runtime**: `Node`
   - **Build Command**: `npm ci`
   - **Start Command**: `npm start` (ejecuta `node src/server.js`)
   - **Health Check Path**: `/health`
3. En **Environment** → **Environment Variables**, agrega:
   - `NODE_ENV` = `production`
   - `PORT` = `10000` (o el puerto asignado automáticamente por Render)
   - `LOG_LEVEL` = `info`
   - `DATABASE_URL` = *(pega el Internal Database URL de tu PostgreSQL en Render)*
   - `SESSION_SECRET` = *(genera un string aleatorio de al menos 64 caracteres, p. ej. con `openssl rand -hex 48`)*
4. Guarda y espera a que el primer build termine.

---

## 3. Aplicar migraciones en Render

Una vez creado el servicio y configurada la variable `DATABASE_URL`:

1. Abre la pestaña **Shell** dentro de tu **Web Service** en Render (o ejecuta localmente apuntando temporalmente al **External Database URL** con `NODE_ENV=production`).
2. Ejecuta:
   ```bash
   npm run migrate
   ```
3. Verifica en la salida que se aplicaron en orden:
   - `001_init.sql`
   - `002_fiscal_columns.sql`
   - `003_metadata.sql`
   - `004_fifo_lots.sql`

*(Nota: si el servicio intentó arrancar antes de correr las migraciones, el endpoint `/health` ya responderá `200` tras `SELECT 1`; luego de migrar quedarán listas todas las tablas y triggers).*

---

## 4. Los 5 chequeos de verificación (Criterios de Aceptación)

### Chequeo 1 — Endpoint `/health` en local
Con el servidor corriendo (`npm run dev`), ejecuta:
```bash
curl -i http://localhost:3000/health
```
**Resultado esperado:** HTTP `200 OK` con cuerpo JSON similar a:
```json
{
  "status": "ok",
  "database": "connected",
  "timestamp": "2025-01-01T00:00:00.000Z",
  "version": "0.1.0"
}
```

### Chequeo 2 — Tablas y vista creadas en PostgreSQL (DBeaver / pgAdmin)
Conéctate a la base de datos de Render (usando **External Database URL** con SSL habilitado) o a tu PostgreSQL local y verifica la existencia de:
- **25 tablas**:
  `users`, `sessions`, `password_reset_tokens`, `warehouses`, `products`, `product_presentations`, `suppliers`, `customers`, `purchases`, `purchase_items`, `purchase_metadata`, `stock_lots`, `movements`, `sales`, `sale_items`, `returns_customer`, `returns_supplier`, `losses`, `adjustments`, `counts`, `count_items`, `audit_log`, `product_locks`, `push_subscriptions`, `schema_migrations`.
- **1 vista**:
  `stock_balances`.

También puedes comprobarlo vía SQL:
```sql
SELECT table_name, table_type
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;
```

### Chequeo 3 — Triggers de blindaje fiscal e índice de unicidad
Ejecuta manualmente en el editor SQL de DBeaver / pgAdmin:

```sql
-- 1) Crear usuario de prueba (debe funcionar)
INSERT INTO users (email, password_hash, nombre)
VALUES ('test@test.com', 'hash', 'Test');

-- 2) Insertar compra válida (debe funcionar)
INSERT INTO purchases (
  supplier_legal_name, supplier_rif, invoice_number, control_number, issue_date, created_by
) VALUES (
  'Test C.A.', 'J-12345678-9', 'F-001', '00-00000001', '2025-01-01', 1
);

-- 3) Intentar modificar un campo fiscal (DEBE FALLAR con: "Campos fiscales son inmutables tras el registro")
UPDATE purchases
SET supplier_rif = 'J-99999999-9'
WHERE invoice_number = 'F-001';

-- 4) Intentar duplicar RIF + número de factura (DEBE FALLAR por violación de uq_supplier_invoice)
INSERT INTO purchases (
  supplier_legal_name, supplier_rif, invoice_number, control_number, issue_date, created_by
) VALUES (
  'Test C.A.', 'J-12345678-9', 'F-001', '00-00000002', '2025-01-02', 1
);
```
*(Opcional: tras verificar, limpia los datos de prueba con `DELETE FROM purchases WHERE invoice_number = 'F-001'; DELETE FROM users WHERE email = 'test@test.com';`.)*

### Chequeo 4 — Idempotencia de `npm run migrate`
Ejecuta el comando dos veces seguidas:
```bash
npm run migrate && npm run migrate
```
**Resultado esperado:** En la segunda ejecución, las 4 migraciones muestran `[SALTADA]` y el proceso finaliza con código `0` sin errores.

### Chequeo 5 — Estructura MVC completa
Verifica el árbol de carpetas de `/src` y `/public`:
```bash
find src public docs -maxdepth 4 | sort
```
Comprueba que existen todas las carpetas MVC (`routes`, `controllers`, `views/json`, `views/pdf`, `models/entities`, `models/repositories`, `models/services`, `models/validators`, `middleware`, `jobs`, `migrations`, `config`, `public/css`, `public/js/core`, `public/js/models`, `public/js/views`, `public/js/controllers`, `public/js/utils`, `public/assets/icons`, `public/assets/images`) y los archivos placeholder correspondientes.
