/**
 * @file /src/routes/reports.routes.js
 * @description Enrutador de reportes (JSON + PDF) y dashboard ejecutivo.
 */

import { Router } from 'express';
import reportsController from '../controllers/reports.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// Dashboard ejecutivo
router.get('/dashboard', requireAuth, reportsController.getDashboard);

// Reportes JSON
router.get('/stock', requireAuth, reportsController.getStockReport);
router.get('/kardex', requireAuth, reportsController.getKardexReport);
router.get('/purchases', requireAuth, reportsController.getPurchasesReport);
router.get('/sales', requireAuth, reportsController.getSalesReport);

// Reportes PDF
router.get('/stock/pdf', requireAuth, reportsController.getStockPdf);
router.get('/kardex/pdf', requireAuth, reportsController.getKardexPdf);
router.get('/purchases/pdf', requireAuth, reportsController.getPurchasesPdf);
router.get('/sales/pdf', requireAuth, reportsController.getSalesPdf);

export default router;
