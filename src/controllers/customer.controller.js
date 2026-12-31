/**
 * @file /src/controllers/customer.controller.js
 * @description Capa Controlador de clientes. Solo orquesta HTTP.
 */

import customerService from '../models/services/customer.service.js';
import catalogView from '../views/json/catalog.view.js';

export const customerController = {
  list: async (req, res, next) => {
    try {
      const result = await customerService.list(req.query);
      res.status(200).json(catalogView.customerList(result.data, result.meta));
    } catch (err) {
      next(err);
    }
  },

  create: async (req, res, next) => {
    try {
      const customer = await customerService.create(req.body, req.user, req.ip);
      res.status(201).json(catalogView.customerOk(customer));
    } catch (err) {
      next(err);
    }
  },

  getById: async (req, res, next) => {
    try {
      const customer = await customerService.getById(req.params.id);
      res.status(200).json(catalogView.customerOk(customer));
    } catch (err) {
      next(err);
    }
  },

  update: async (req, res, next) => {
    try {
      const customer = await customerService.update(
        req.params.id,
        req.body,
        req.user,
        req.ip,
      );
      res.status(200).json(catalogView.customerOk(customer));
    } catch (err) {
      next(err);
    }
  },

  softDelete: async (req, res, next) => {
    try {
      await customerService.softDelete(req.params.id, req.user, req.ip);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
};

export default customerController;
