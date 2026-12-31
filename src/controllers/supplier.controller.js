/**
 * @file /src/controllers/supplier.controller.js
 * @description Capa Controlador de proveedores. Solo orquesta HTTP.
 */

import supplierService from '../models/services/supplier.service.js';
import catalogView from '../views/json/catalog.view.js';

export const supplierController = {
  list: async (req, res, next) => {
    try {
      const result = await supplierService.list(req.query);
      res.status(200).json(catalogView.supplierList(result.data, result.meta));
    } catch (err) {
      next(err);
    }
  },

  create: async (req, res, next) => {
    try {
      const supplier = await supplierService.create(req.body, req.user, req.ip);
      res.status(201).json(catalogView.supplierOk(supplier));
    } catch (err) {
      next(err);
    }
  },

  getById: async (req, res, next) => {
    try {
      const supplier = await supplierService.getById(req.params.id);
      res.status(200).json(catalogView.supplierOk(supplier));
    } catch (err) {
      next(err);
    }
  },

  update: async (req, res, next) => {
    try {
      const supplier = await supplierService.update(
        req.params.id,
        req.body,
        req.user,
        req.ip,
      );
      res.status(200).json(catalogView.supplierOk(supplier));
    } catch (err) {
      next(err);
    }
  },

  softDelete: async (req, res, next) => {
    try {
      await supplierService.softDelete(req.params.id, req.user, req.ip);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
};

export default supplierController;
