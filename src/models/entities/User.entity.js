/**
 * @file /src/models/entities/User.entity.js
 * @description Transforma filas de users en objetos públicos seguros (sin password_hash).
 */

export const toPublicUser = (row) => {
  if (!row) return null;
  const { id, email, nombre, rol } = row;
  return { id: Number(id), email, nombre, rol };
};

export default { toPublicUser };
