/**
 * @file /src/models/entities/Supplier.entity.js
 * @description Transforma filas de suppliers en objetos públicos de dominio.
 */

export const toPublicSupplier = (row) => {
  if (!row) return null;
  return {
    id: Number(row.id),
    legal_name: row.legal_name,
    rif: row.rif,
    address: row.address,
    phone: row.phone,
    email: row.email,
    contact_name: row.contact_name,
    active: row.active,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
};

export default { toPublicSupplier };
