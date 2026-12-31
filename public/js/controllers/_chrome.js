/**
 * @file /public/js/controllers/_chrome.js
 * @description Setup del chrome (sidebar + header) para páginas autenticadas.
 */

import { renderSidebar } from '../views/layout/sidebar.view.js';
import { renderHeader } from '../views/layout/header.view.js';
import authModel from '../models/auth.model.js';
import authController from './auth.controller.js';
import { getTheme, toggleThemeAndRerender } from '../utils/theme.js';
import { toggleSidebar } from '../views/layout/sidebar.view.js';

/**
 * Monta sidebar + header, marca data-view="app" y devuelve el chrome listo.
 * @param {string} title  Título de la página actual
 */
export const setupChrome = (title) => {
  const app = document.getElementById('app');
  if (app) app.dataset.view = 'app';

  renderSidebar({
    user: authModel.getCurrentUser(),
    onLogout: () => authController.logout(),
  });

  renderHeader({
    title,
    theme: getTheme(),
    onToggleTheme: toggleThemeAndRerender,
    onToggleSidebar: toggleSidebar,
  });
};

export default { setupChrome };
