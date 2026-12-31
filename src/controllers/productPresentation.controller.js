/**
 * @file /src/controllers/productPresentation.controller.js
 * @description Capa Controlador de presentaciones de producto.
 */

import presentationService from '../models/services/productPresentation.service.js';
import catalogView from '../views/json/catalog.view.js';

export const productPresentationController = {
  list: async (req, res, next) => {
    try {
      const presentations = await presentationService.listByProduct(
        req.params.id,
      );
      res.status(200).json(catalogView.presentationList(presentations));
    } catch (err) {
      next(err);
    }
  },

  create: async (req, res, next) => {
    try {
      const presentation = await presentationService.create(
        req.params.id,
        req.body,
        req.user,
        req.ip,
      );
      res.status(201).json(catalogView.presentationOk(presentation));
    } catch (err) {
      next(err);
    }
  },

  update: async (req, res, next) => {
    try {
      const presentation = await presentationService.update(
        req.params.id,
        req.params.pid,
        req.body,
        req.user,
        req.ip,
      );
      res.status(200).json(catalogView.presentationOk(presentation));
    } catch (err) {
      next(err);
    }
  },

  delete: async (req, res, next) => {
    try {
      await presentationService.deleteById(
        req.params.id,
        req.params.pid,
        req.user,
        req.ip,
      );
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
};

export default productPresentationController;
