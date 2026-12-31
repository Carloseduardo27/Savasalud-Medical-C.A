-- ============================================================================
-- Migración: 004_fifo_lots.sql
-- Descripción: Lotes PEPS (FIFO), libro mayor de movimientos, vista de saldos
--              calculados, ventas, devoluciones, mermas, ajustes, conteos
--              físicos, auditoría universal, bloqueos de edición y push.
-- ============================================================================

-- Lotes PEPS (FIFO) por producto y almacén
CREATE TABLE stock_lots (
  id               BIGSERIAL PRIMARY KEY,
  product_id       BIGINT NOT NULL REFERENCES products(id),
  warehouse_id     BIGINT NOT NULL REFERENCES warehouses(id) DEFAULT 1,
  lot_code         VARCHAR(50),
  qty_initial      NUMERIC(12,4) NOT NULL CHECK (qty_initial > 0),
  qty_remaining    NUMERIC(12,4) NOT NULL CHECK (qty_remaining >= 0),
  unit_cost_real   NUMERIC(12,4) NOT NULL CHECK (unit_cost_real >= 0),
  expiration_date  DATE,
  received_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  purchase_item_id BIGINT REFERENCES purchase_items(id)
);

-- Índice crítico para SELECT ... FOR UPDATE SKIP LOCKED en ventas PEPS
CREATE INDEX idx_stock_lots_fifo
  ON stock_lots (product_id, warehouse_id, received_at ASC, id ASC)
  WHERE qty_remaining > 0;

-- Movimientos inmutables de inventario (fuente de verdad del stock)
CREATE TABLE movements (
  id             BIGSERIAL PRIMARY KEY,
  tipo           VARCHAR(30) NOT NULL CHECK (
                   tipo IN (
                     'compra',
                     'venta',
                     'merma',
                     'ajuste_positivo',
                     'ajuste_negativo',
                     'devolucion_cliente',
                     'devolucion_proveedor'
                   )
                 ),
  product_id     BIGINT NOT NULL REFERENCES products(id),
  warehouse_id   BIGINT NOT NULL REFERENCES warehouses(id),
  qty_base       NUMERIC(12,4) NOT NULL,
  unit_cost      NUMERIC(12,4),
  total_cost     NUMERIC(12,4),
  reference_type VARCHAR(30),
  reference_id   BIGINT,
  lot_id         BIGINT REFERENCES stock_lots(id),
  notes          TEXT,
  created_by     BIGINT NOT NULL REFERENCES users(id),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_movements_product_date
  ON movements (product_id, created_at DESC);

-- Vista fuente de verdad de saldos disponibles (regla 4.1: sin edición manual)
CREATE OR REPLACE VIEW stock_balances AS
SELECT
  product_id,
  warehouse_id,
  SUM(
    CASE
      WHEN tipo IN ('compra', 'ajuste_positivo', 'devolucion_cliente') THEN qty_base
      WHEN tipo IN ('venta', 'merma', 'ajuste_negativo', 'devolucion_proveedor') THEN -qty_base
      ELSE 0
    END
  ) AS qty_available
FROM movements
GROUP BY product_id, warehouse_id;

-- Ventas
CREATE TABLE sales (
  id               BIGSERIAL PRIMARY KEY,
  customer_id      BIGINT REFERENCES customers(id),
  warehouse_id     BIGINT NOT NULL REFERENCES warehouses(id) DEFAULT 1,
  subtotal         NUMERIC(12,4) DEFAULT 0,
  discount         NUMERIC(12,4) DEFAULT 0,
  total            NUMERIC(12,4) DEFAULT 0,
  costo_peps_total NUMERIC(12,4) DEFAULT 0,
  margen           NUMERIC(12,4) DEFAULT 0,
  currency_code    VARCHAR(3) DEFAULT 'VES',
  notes            TEXT,
  created_by       BIGINT NOT NULL REFERENCES users(id),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ítems de venta (retención indefinida vía ON DELETE RESTRICT)
CREATE TABLE sale_items (
  id                BIGSERIAL PRIMARY KEY,
  sale_id           BIGINT NOT NULL REFERENCES sales(id) ON DELETE RESTRICT,
  product_id        BIGINT NOT NULL REFERENCES products(id),
  presentation_name VARCHAR(50),
  factor            NUMERIC(12,4),
  qty_presentation  NUMERIC(12,4) NOT NULL,
  qty_base          NUMERIC(12,4) NOT NULL,
  unit_price        NUMERIC(12,4) NOT NULL,
  subtotal          NUMERIC(12,4) NOT NULL,
  costo_peps        NUMERIC(12,4) NOT NULL
);

-- Devoluciones de clientes
CREATE TABLE returns_customer (
  id         BIGSERIAL PRIMARY KEY,
  sale_id    BIGINT REFERENCES sales(id),
  product_id BIGINT NOT NULL REFERENCES products(id),
  qty_base   NUMERIC(12,4) NOT NULL,
  estado     VARCHAR(20) CHECK (estado IN ('vendible', 'dañada')),
  reason     TEXT,
  created_by BIGINT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Devoluciones a proveedores
CREATE TABLE returns_supplier (
  id          BIGSERIAL PRIMARY KEY,
  purchase_id BIGINT REFERENCES purchases(id),
  product_id  BIGINT NOT NULL REFERENCES products(id),
  qty_base    NUMERIC(12,4) NOT NULL,
  reason      TEXT,
  created_by  BIGINT NOT NULL REFERENCES users(id),
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Mermas con motivo obligatorio y respaldo fotográfico
CREATE TABLE losses (
  id           BIGSERIAL PRIMARY KEY,
  product_id   BIGINT NOT NULL REFERENCES products(id),
  warehouse_id BIGINT NOT NULL REFERENCES warehouses(id) DEFAULT 1,
  qty_base     NUMERIC(12,4) NOT NULL CHECK (qty_base > 0),
  motivo       VARCHAR(30) NOT NULL CHECK (motivo IN ('daño', 'rotura', 'robo', 'vencimiento')),
  notes        TEXT,
  foto_path    VARCHAR(255),
  created_by   BIGINT NOT NULL REFERENCES users(id),
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- Ajustes auditados de inventario
CREATE TABLE adjustments (
  id           BIGSERIAL PRIMARY KEY,
  product_id   BIGINT NOT NULL REFERENCES products(id),
  warehouse_id BIGINT NOT NULL REFERENCES warehouses(id) DEFAULT 1,
  qty_base     NUMERIC(12,4) NOT NULL CHECK (qty_base <> 0),
  motivo       TEXT NOT NULL,
  count_id     BIGINT,
  created_by   BIGINT NOT NULL REFERENCES users(id),
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- Conteos físicos y cíclicos
CREATE TABLE counts (
  id                BIGSERIAL PRIMARY KEY,
  status            VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  filtro_category   VARCHAR(100),
  filtro_product_id BIGINT REFERENCES products(id),
  notes             TEXT,
  created_by        BIGINT NOT NULL REFERENCES users(id),
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  closed_at         TIMESTAMPTZ,
  closed_by         BIGINT REFERENCES users(id)
);

-- Ítems de conteo físico
CREATE TABLE count_items (
  id           BIGSERIAL PRIMARY KEY,
  count_id     BIGINT NOT NULL REFERENCES counts(id) ON DELETE CASCADE,
  product_id   BIGINT NOT NULL REFERENCES products(id),
  qty_system   NUMERIC(12,4) NOT NULL,
  qty_physical NUMERIC(12,4),
  difference   NUMERIC(12,4),
  UNIQUE (count_id, product_id)
);

-- Registro universal de auditoría
CREATE TABLE audit_log (
  id          BIGSERIAL PRIMARY KEY,
  user_id     BIGINT NOT NULL REFERENCES users(id),
  action      VARCHAR(50) NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id   BIGINT NOT NULL,
  diff        JSONB,
  ip_address  INET,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_entity
  ON audit_log (entity_type, entity_id, created_at DESC);

-- Bloqueo lógico de edición simultánea de productos
CREATE TABLE product_locks (
  product_id BIGINT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  locked_by  BIGINT NOT NULL REFERENCES users(id),
  locked_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Suscripciones Web Push (VAPID)
CREATE TABLE push_subscriptions (
  id         BIGSERIAL PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id),
  endpoint   TEXT NOT NULL,
  p256dh     TEXT NOT NULL,
  auth       TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, endpoint)
);
