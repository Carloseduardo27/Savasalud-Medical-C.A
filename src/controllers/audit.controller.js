/**
 * @file /src/controllers/audit.controller.js
 * @description Capa Controlador de auditoría. Solo orquesta HTTP.
 */

import auditService from '../models/services/audit.service.js';
import auditView from '../views/json/audit.view.js';

export const auditController = {
  list: async (req, res, next) => {
    try {
      const result = await auditService.list(req.query);
      res.status(200).json(auditView.list(result.data, result.meta));
    } catch (err) {
      next(err);
    }
  },

  getById: async (req, res, next) => {
    try {
      const row = await auditService.getById(req.params.id);
      res.status(200).json(auditView.detail(row));
    } catch (err) {
      next(err);
    }
  },
};

export default auditController;
