/**
 * @file /src/controllers/sale.controller.js
 * @description Capa Controlador de ventas. Solo orquesta HTTP.
 */

import saleService from '../models/services/sale.service.js';
import saleView from '../views/json/sale.view.js';

export const saleController = {
  create: async (req, res, next) => {
    try {
      const result = await saleService.create(req.body, req.user, req.ip);
      res.status(201).json(saleView.created(result));
    } catch (err) {
      next(err);
    }
  },

  list: async (req, res, next) => {
    try {
      const result = await saleService.list(req.query);
      res.status(200).json(saleView.list(result.data, result.meta));
    } catch (err) {
      next(err);
    }
  },

  getById: async (req, res, next) => {
    try {
      const result = await saleService.getById(req.params.id);
      res.status(200).json(saleView.detail(result));
    } catch (err) {
      next(err);
    }
  },
};

export default saleController;
