/**
 * @file /src/controllers/reports.controller.js
 * @description Capa Controlador de reportes y dashboard ejecutivo.
 * JSON + PDF. Solo orquesta HTTP. Cero SQL.
 */

import dashboardService from '../models/services/dashboard.service.js';
import reportsService from '../models/services/reports.service.js';
import dashboardView from '../views/json/dashboard.view.js';
import reportsView from '../views/json/reports.view.js';
import stockPdfView from '../views/pdf/stock.view.js';
import kardexPdfView from '../views/pdf/kardex.view.js';
import purchasesPdfView from '../views/pdf/purchases.view.js';
import salesPdfView from '../views/pdf/sales.view.js';
import { AppError } from '../models/errors/AppError.js';

export const reportsController = {
  // ============================================================
  // Dashboard
  // ============================================================
  getDashboard: async (req, res, next) => {
    try {
      const range = req.query.range || '30d';
      const result = await dashboardService.getDashboard(range);
      res.status(200).json(dashboardView.get(result));
    } catch (err) {
      next(err);
    }
  },

  // ============================================================
  // JSON — Stock
  // ============================================================
  getStockReport: async (req, res, next) => {
    try {
      const includeZero = req.query.includeZero !== 'false';
      const includeInactive = req.query.includeInactive === 'true';
      const result = await reportsService.getStockReport({
        includeZero,
        includeInactive,
      });
      res.status(200).json(reportsView.stock(result));
    } catch (err) {
      next(err);
    }
  },

  // ============================================================
  // JSON — Kardex
  // ============================================================
  getKardexReport: async (req, res, next) => {
    try {
      const productId = Number(req.query.product_id);
      if (!Number.isInteger(productId) || productId < 1) {
        throw new AppError(
          'product_id es obligatorio y debe ser un entero positivo',
          {
            status: 422,
            code: 'VALIDATION_FAILED',
            details: {
              fields: [
                { field: 'product_id', message: 'Requerido, entero positivo' },
              ],
            },
          },
        );
      }
      const result = await reportsService.getKardexReport({
        product_id: productId,
        fecha_desde: req.query.fecha_desde || null,
        fecha_hasta: req.query.fecha_hasta || null,
      });
      res.status(200).json(reportsView.kardex(result));
    } catch (err) {
      next(err);
    }
  },

  // ============================================================
  // JSON — Compras
  // ============================================================
  getPurchasesReport: async (req, res, next) => {
    try {
      const result = await reportsService.getPurchasesReport({
        fecha_desde: req.query.fecha_desde || null,
        fecha_hasta: req.query.fecha_hasta || null,
        supplier_rif: req.query.supplier_rif || null,
      });
      res.status(200).json(reportsView.purchases(result));
    } catch (err) {
      next(err);
    }
  },

  // ============================================================
  // JSON — Ventas
  // ============================================================
  getSalesReport: async (req, res, next) => {
    try {
      const customerIdRaw = req.query.customer_id;
      let customer_id = null;
      if (customerIdRaw !== undefined && customerIdRaw !== '') {
        const n = Number(customerIdRaw);
        if (!Number.isInteger(n) || n < 1) {
          throw new AppError('customer_id inválido', {
            status: 422,
            code: 'VALIDATION_FAILED',
            details: {
              fields: [
                {
                  field: 'customer_id',
                  message: 'Debe ser un entero positivo',
                },
              ],
            },
          });
        }
        customer_id = n;
      }
      const result = await reportsService.getSalesReport({
        fecha_desde: req.query.fecha_desde || null,
        fecha_hasta: req.query.fecha_hasta || null,
        customer_id,
      });
      res.status(200).json(reportsView.sales(result));
    } catch (err) {
      next(err);
    }
  },

  // ============================================================
  // PDF — Stock
  // ============================================================
  getStockPdf: async (req, res, next) => {
    try {
      const includeZero = req.query.includeZero !== 'false';
      const includeInactive = req.query.includeInactive === 'true';
      const result = await reportsService.getStockReport({
        includeZero,
        includeInactive,
      });
      stockPdfView.streamStockPdf(res, result);
    } catch (err) {
      next(err);
    }
  },

  // ============================================================
  // PDF — Kardex
  // ============================================================
  getKardexPdf: async (req, res, next) => {
    try {
      const productId = Number(req.query.product_id);
      if (!Number.isInteger(productId) || productId < 1) {
        throw new AppError(
          'product_id es obligatorio y debe ser un entero positivo',
          {
            status: 422,
            code: 'VALIDATION_FAILED',
            details: {
              fields: [
                { field: 'product_id', message: 'Requerido, entero positivo' },
              ],
            },
          },
        );
      }
      const result = await reportsService.getKardexReport({
        product_id: productId,
        fecha_desde: req.query.fecha_desde || null,
        fecha_hasta: req.query.fecha_hasta || null,
      });
      kardexPdfView.streamKardexPdf(res, result);
    } catch (err) {
      next(err);
    }
  },

  // ============================================================
  // PDF — Compras
  // ============================================================
  getPurchasesPdf: async (req, res, next) => {
    try {
      const result = await reportsService.getPurchasesReport({
        fecha_desde: req.query.fecha_desde || null,
        fecha_hasta: req.query.fecha_hasta || null,
        supplier_rif: req.query.supplier_rif || null,
      });
      purchasesPdfView.streamPurchasesPdf(res, result);
    } catch (err) {
      next(err);
    }
  },

  // ============================================================
  // PDF — Ventas
  // ============================================================
  getSalesPdf: async (req, res, next) => {
    try {
      const customerIdRaw = req.query.customer_id;
      let customer_id = null;
      if (customerIdRaw !== undefined && customerIdRaw !== '') {
        const n = Number(customerIdRaw);
        if (!Number.isInteger(n) || n < 1) {
          throw new AppError('customer_id inválido', {
            status: 422,
            code: 'VALIDATION_FAILED',
            details: {
              fields: [
                {
                  field: 'customer_id',
                  message: 'Debe ser un entero positivo',
                },
              ],
            },
          });
        }
        customer_id = n;
      }
      const result = await reportsService.getSalesReport({
        fecha_desde: req.query.fecha_desde || null,
        fecha_hasta: req.query.fecha_hasta || null,
        customer_id,
      });
      salesPdfView.streamSalesPdf(res, result);
    } catch (err) {
      next(err);
    }
  },
};

export default reportsController;
