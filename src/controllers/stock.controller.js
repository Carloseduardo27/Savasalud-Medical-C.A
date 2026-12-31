/**
 * @file /src/controllers/stock.controller.js
 * @description Capa Controlador de stock derivado. Solo orquesta HTTP.
 */

import stockService from '../models/services/stock.service.js';
import stockView from '../views/json/stock.view.js';

export const stockController = {
  listBalances: async (req, res, next) => {
    try {
      const result = await stockService.listBalances(req.query);
      res.status(200).json(stockView.listBalances(result.data, result.meta));
    } catch (err) {
      next(err);
    }
  },

  kardex: async (req, res, next) => {
    try {
      const result = await stockService.getKardex(
        req.params.productId,
        req.query,
      );
      res.status(200).json(stockView.kardex(result));
    } catch (err) {
      next(err);
    }
  },

  reorder: async (req, res, next) => {
    try {
      const result = await stockService.listReorder(req.query);
      res.status(200).json(stockView.listReorder(result.data, result.meta));
    } catch (err) {
      next(err);
    }
  },
};

export default stockController;
