/**
 * @file /src/controllers/purchase.controller.js
 * @description Capa Controlador de compras. Solo orquesta HTTP.
 */

import purchaseService from '../models/services/purchase.service.js';
import purchaseView from '../views/json/purchase.view.js';
import purchasePdfView from '../views/pdf/purchase.view.js';

export const purchaseController = {
  create: async (req, res, next) => {
    try {
      const result = await purchaseService.create(req.body, req.user, req.ip);
      res.status(201).json(purchaseView.created(result));
    } catch (err) {
      next(err);
    }
  },

  list: async (req, res, next) => {
    try {
      const result = await purchaseService.list(req.query);
      res.status(200).json(purchaseView.list(result.data, result.meta));
    } catch (err) {
      next(err);
    }
  },

  getById: async (req, res, next) => {
    try {
      const result = await purchaseService.getById(req.params.id);
      res.status(200).json(purchaseView.detail(result));
    } catch (err) {
      next(err);
    }
  },

  getPdf: async (req, res, next) => {
    try {
      const result = await purchaseService.getById(req.params.id);
      const filename = `compra-${result.purchase.id}.pdf`;
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${filename}"`,
      );
      purchasePdfView.stream(res, result);
    } catch (err) {
      next(err);
    }
  },
};

export default purchaseController;
