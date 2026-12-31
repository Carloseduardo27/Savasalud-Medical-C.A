/**
 * @file /src/controllers/product.controller.js
 * @description Capa Controlador de productos. Solo orquesta HTTP.
 */

import productService from '../models/services/product.service.js';
import catalogView from '../views/json/catalog.view.js';

export const productController = {
  list: async (req, res, next) => {
    try {
      const result = await productService.list(req.query);
      res.status(200).json(catalogView.productList(result.data, result.meta));
    } catch (err) {
      next(err);
    }
  },

  create: async (req, res, next) => {
    try {
      const product = await productService.create(req.body, req.user, req.ip);
      res.status(201).json(catalogView.productOk(product));
    } catch (err) {
      next(err);
    }
  },

  getById: async (req, res, next) => {
    try {
      const product = await productService.getById(req.params.id);
      res.status(200).json(catalogView.productOk(product));
    } catch (err) {
      next(err);
    }
  },

  update: async (req, res, next) => {
    try {
      const product = await productService.update(
        req.params.id,
        req.body,
        req.user,
        req.ip,
      );
      res.status(200).json(catalogView.productOk(product));
    } catch (err) {
      next(err);
    }
  },

  softDelete: async (req, res, next) => {
    try {
      await productService.softDelete(req.params.id, req.user, req.ip);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },

  acquireLock: async (req, res, next) => {
    try {
      const result = await productService.acquireLock({
        productId: req.params.id,
        user: req.user,
        ipAddress: req.ip,
      });
      res
        .status(200)
        .json(catalogView.lockGranted(result.locked_at, result.expires_at));
    } catch (err) {
      next(err);
    }
  },

  releaseLock: async (req, res, next) => {
    try {
      await productService.releaseLock({
        productId: req.params.id,
        user: req.user,
        ipAddress: req.ip,
      });
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
};

export default productController;
