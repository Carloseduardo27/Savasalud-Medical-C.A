-- ============================================================================
-- Migración: 001_init.sql
-- Descripción: Tablas base de usuarios, sesiones, recuperación de clave,
--              almacenes, catálogo de productos, presentaciones, proveedores
--              y clientes.
-- ============================================================================

-- Usuarios administradores del sistema (3 socios de igual jerarquía)
CREATE TABLE users (
  id            BIGSERIAL PRIMARY KEY,
  email         VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  nombre        VARCHAR(100) NOT NULL,
  rol           VARCHAR(20) NOT NULL DEFAULT 'admin',
  active        BOOLEAN DEFAULT true,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- Sesiones activas (cookies HTTP-only)
CREATE TABLE sessions (
  id         VARCHAR(64) PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tokens de recuperación de contraseña
CREATE TABLE password_reset_tokens (
  id         BIGSERIAL PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token      VARCHAR(64) UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Almacenes / ubicaciones (diseño escalable; almacén principal id=1 en MVP)
CREATE TABLE warehouses (
  id         BIGSERIAL PRIMARY KEY,
  name       VARCHAR(100) NOT NULL,
  address    TEXT,
  active     BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO warehouses (id, name) VALUES (1, 'Almacén Principal');
SELECT setval(pg_get_serial_sequence('warehouses', 'id'), (SELECT COALESCE(MAX(id), 1) FROM warehouses));

-- Catálogo de productos
CREATE TABLE products (
  id            BIGSERIAL PRIMARY KEY,
  sku           VARCHAR(50) UNIQUE NOT NULL,
  barcode       VARCHAR(100) UNIQUE,
  name          VARCHAR(255) NOT NULL,
  description   TEXT,
  category      VARCHAR(100),
  base_unit     VARCHAR(20) NOT NULL,
  stock_minimo  NUMERIC(12,4) DEFAULT 0,
  punto_reorden NUMERIC(12,4) DEFAULT 0,
  version       INTEGER NOT NULL DEFAULT 1,
  active        BOOLEAN DEFAULT true,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_products_name ON products (name);
CREATE INDEX idx_products_category ON products (category);
CREATE INDEX idx_products_sku ON products (sku);
CREATE INDEX idx_products_barcode ON products (barcode) WHERE barcode IS NOT NULL;

-- Presentaciones y factores de conversión hacia la unidad base
CREATE TABLE product_presentations (
  id         BIGSERIAL PRIMARY KEY,
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  name       VARCHAR(50) NOT NULL,
  factor     NUMERIC(12,4) NOT NULL CHECK (factor > 0),
  UNIQUE (product_id, name)
);

-- Proveedores locales
CREATE TABLE suppliers (
  id           BIGSERIAL PRIMARY KEY,
  legal_name   VARCHAR(200) NOT NULL,
  rif          VARCHAR(20) UNIQUE NOT NULL,
  address      TEXT,
  phone        VARCHAR(30),
  email        VARCHAR(100),
  contact_name VARCHAR(100),
  active       BOOLEAN DEFAULT true,
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  updated_at   TIMESTAMPTZ DEFAULT NOW()
);

-- Clientes
CREATE TABLE customers (
  id         BIGSERIAL PRIMARY KEY,
  name       VARCHAR(200) NOT NULL,
  rif        VARCHAR(20),
  phone      VARCHAR(30),
  email      VARCHAR(100),
  address    TEXT,
  active     BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
