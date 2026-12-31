/**
 * @file /public/js/controllers/auth.controller.js
 * @description Controladores de autenticación. Orquestan modelo + vistas +
 * router. No manipulan el árbol DOM directamente (delegan a las vistas).
 */

import authModel from '../models/auth.model.js';
import router from '../core/router.js';
import toast from '../views/components/toast.view.js';
import { renderHeader } from '../views/layout/header.view.js';
import { renderSidebar, toggleSidebar } from '../views/layout/sidebar.view.js';

/**
 * Página de login. Pública.
 * El controller pasa onSubmit al view; si el modelo falla, el error se
 * propaga al view (catch inline) — no hay toast para errores de login.
 * En éxito, toast + redirect a home.
 */
const loginPage = async ({ view, mount }) => {
  const app = document.getElementById('app');
  if (app) app.dataset.view = 'auth';
  renderHeader({ title: 'Ingresar' });

  view(mount, {
    onSubmit: async ({ email, password }) => {
      const user = await authModel.login(email, password);
      toast.success(`Bienvenido, ${user.nombre}`);
      router.navigate('/');
    },
  });
};

/**
 * Página de "recuperar contraseña". Pública.
 * Backend responde 200 siempre (anti-enumeración).
 */
const forgotPasswordPage = async ({ view, mount }) => {
  const app = document.getElementById('app');
  if (app) app.dataset.view = 'auth';
  renderHeader({ title: 'Recuperar contraseña' });

  view(mount, {
    onSubmit: async ({ email }) => {
      const result = await authModel.forgotPassword(email);
      toast.success(
        result?.message ||
          'Si el email existe, recibirás instrucciones de recuperación.',
      );
      router.navigate('/login');
    },
  });
};

/**
 * Página de "nueva contraseña". Pública. Lee token de query ?token=xxx.
 */
const resetPasswordPage = async ({ view, mount, query }) => {
  const app = document.getElementById('app');
  if (app) app.dataset.view = 'auth';
  renderHeader({ title: 'Nueva contraseña' });

  const token = query?.token || '';
  view(mount, {
    token,
    onSubmit: async ({ newPassword }) => {
      await authModel.resetPassword(token, newPassword);
      toast.success('Contraseña actualizada. Inicia sesión.');
      router.navigate('/login');
    },
  });
};

/**
 * Página de "cambiar contraseña". Requiere auth.
 * Muestra chrome completo (sidebar + header).
 */
const changePasswordPage = async ({ view, mount }) => {
  const app = document.getElementById('app');
  if (app) app.dataset.view = 'app';

  renderSidebar();
  renderHeader({
    title: 'Cambiar contraseña',
    user: authModel.getCurrentUser(),
    onToggleSidebar: toggleSidebar,
    onLogout: () => authController.logout(),
    onChangePassword: () => router.navigate('/change-password'),
  });

  view(mount, {
    onSubmit: async ({ currentPassword, newPassword }) => {
      await authModel.changePassword(currentPassword, newPassword);
      toast.success('Contraseña actualizada.');
      router.navigate('/');
    },
  });
};

/**
 * Logout. Limpia sesión y redirige a /login.
 */
const logout = async () => {
  try {
    await authModel.logout();
  } catch (err) {
    console.warn('[auth.controller] logout error:', err?.message);
  }
  toast.info('Sesión cerrada.');
  router.navigate('/login');
};

export const authController = {
  loginPage,
  forgotPasswordPage,
  resetPasswordPage,
  changePasswordPage,
  logout,
};

export default authController;
