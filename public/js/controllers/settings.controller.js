/**
 * @file /public/js/controllers/settings.controller.js
 * @description Controlador de Configuración. Solo orquesta.
 */

import authModel from '../models/auth.model.js';
import { setupChrome } from './_chrome.js';

const settingsPage = async ({ view, mount }) => {
  setupChrome('Configuración');
  view(mount, {
    user: authModel.getCurrentUser(),
  });
};

export const settingsController = { settingsPage };

export default settingsController;
