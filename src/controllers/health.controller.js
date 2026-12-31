/**
 * @file /src/controllers/health.controller.js
 * @description Controlador de /health.
 */

import { query } from '../config/db.js';
import healthView from '../views/json/health.view.js';

export const healthController = {
  check: async (_req, res) => {
    try {
      await query('SELECT 1');
      return res.status(200).json(healthView.ok());
    } catch {
      return res.status(503).json(healthView.degraded());
    }
  },
};

export default healthController;
