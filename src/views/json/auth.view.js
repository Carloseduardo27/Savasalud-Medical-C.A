/**
 * @file /src/views/json/auth.view.js
 * @description Capa Vista (JSON) para autenticación.
 */

const sanitizeUser = ({ id, email, nombre, rol }) => ({
  id,
  email,
  nombre,
  rol,
});

export const authView = {
  loginOk: (user) => ({ user: sanitizeUser(user) }),
  meOk: (user) => ({ user: sanitizeUser(user) }),
  message: (text) => ({ message: text }),
};

export default authView;
