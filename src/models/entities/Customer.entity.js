/**
 * @file /src/models/entities/Customer.entity.js
 * @description Transforma filas de customers en objetos públicos de dominio.
 */

export const toPublicCustomer = (row) => {
  if (!row) return null;
  return {
    id: Number(row.id),
    name: row.name,
    rif: row.rif,
    phone: row.phone,
    email: row.email,
    address: row.address,
    active: row.active,
    created_at: row.created_at,
  };
};

export default { toPublicCustomer };
