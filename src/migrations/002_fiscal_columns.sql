-- ============================================================================
-- Migración: 002_fiscal_columns.sql
-- Descripción: Tablas de compras y sus ítems con blindaje fiscal obligatorio,
--              unicidad de factura por proveedor, inmutabilidad de campos
--              fiscales vía trigger y actualización automática de updated_at.
-- ============================================================================

-- Compras directas con campos fiscales obligatorios
CREATE TABLE purchases (
  id                  BIGSERIAL PRIMARY KEY,
  supplier_id         BIGINT REFERENCES suppliers(id),
  supplier_legal_name VARCHAR(200) NOT NULL,
  supplier_rif        VARCHAR(20) NOT NULL,
  invoice_number      VARCHAR(50) NOT NULL,
  control_number      VARCHAR(50) NOT NULL,
  issue_date          DATE NOT NULL,
  warehouse_id        BIGINT NOT NULL REFERENCES warehouses(id) DEFAULT 1,
  freight_cost        NUMERIC(12,4) DEFAULT 0,
  subtotal_base       NUMERIC(12,4) DEFAULT 0,
  iva_total           NUMERIC(12,4) DEFAULT 0,
  total               NUMERIC(12,4) DEFAULT 0,
  currency_code       VARCHAR(3) DEFAULT 'VES',
  exchange_rate       NUMERIC(12,4),
  status              VARCHAR(20) NOT NULL DEFAULT 'confirmed',
  created_by          BIGINT NOT NULL REFERENCES users(id),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Impide el doble registro de una misma factura para el mismo RIF de proveedor
CREATE UNIQUE INDEX uq_supplier_invoice
  ON purchases (supplier_rif, invoice_number);

-- Ítems de compra (retención indefinida vía ON DELETE RESTRICT)
CREATE TABLE purchase_items (
  id                  BIGSERIAL PRIMARY KEY,
  purchase_id         BIGINT NOT NULL REFERENCES purchases(id) ON DELETE RESTRICT,
  product_id          BIGINT NOT NULL REFERENCES products(id),
  presentation_name   VARCHAR(50) NOT NULL,
  factor              NUMERIC(12,4) NOT NULL,
  qty_presentation    NUMERIC(12,4) NOT NULL CHECK (qty_presentation > 0),
  qty_base            NUMERIC(12,4) NOT NULL,
  unit_cost           NUMERIC(12,4) NOT NULL CHECK (unit_cost >= 0),
  iva_rate            NUMERIC(5,2) DEFAULT 0,
  subtotal_base       NUMERIC(12,4) NOT NULL,
  iva_amount          NUMERIC(12,4) NOT NULL DEFAULT 0,
  costo_real_unitario NUMERIC(12,4) NOT NULL
);

-- Blindaje de inmutabilidad: prohíbe modificar los 5 campos fiscales tras el registro
CREATE OR REPLACE FUNCTION lock_fiscal_fields() RETURNS trigger AS $$
BEGIN
  IF NEW.supplier_legal_name IS DISTINCT FROM OLD.supplier_legal_name
     OR NEW.supplier_rif       IS DISTINCT FROM OLD.supplier_rif
     OR NEW.invoice_number     IS DISTINCT FROM OLD.invoice_number
     OR NEW.control_number     IS DISTINCT FROM OLD.control_number
     OR NEW.issue_date         IS DISTINCT FROM OLD.issue_date THEN
    RAISE EXCEPTION 'Campos fiscales son inmutables tras el registro';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_purchases_fiscal_immutable
  BEFORE UPDATE ON purchases
  FOR EACH ROW
  EXECUTE FUNCTION lock_fiscal_fields();

-- Función reutilizable para actualizar updated_at en tablas maestras
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON products
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_suppliers_updated_at
  BEFORE UPDATE ON suppliers
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();
