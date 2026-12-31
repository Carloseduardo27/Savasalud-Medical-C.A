-- ============================================================================
-- Migración: 003_metadata.sql
-- Descripción: Contenedor dinámico clave-valor (purchase_metadata) para
--              absorber campos variables de facturas sin alterar el esquema
--              transaccional base y garantizar trazabilidad indefinida.
-- ============================================================================

CREATE TABLE purchase_metadata (
  id          BIGSERIAL PRIMARY KEY,
  purchase_id BIGINT NOT NULL REFERENCES purchases(id) ON DELETE RESTRICT,
  meta_key    VARCHAR(80) NOT NULL,
  meta_value  TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by  BIGINT NOT NULL REFERENCES users(id),
  UNIQUE (purchase_id, meta_key)
);

CREATE INDEX idx_meta_key ON purchase_metadata (meta_key);
