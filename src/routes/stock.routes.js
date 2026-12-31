/**
 * @file /src/routes/stock.routes.js
 * @description Enrutador de stock derivado. Solo lectura (§4.1).
 */

import { Router } from 'express';
import stockController from '../controllers/stock.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// /reorder antes de /:productId (buena práctica, aunque no colisionan)
router.get('/reorder', requireAuth, stockController.reorder);
router.get('/:productId/kardex', requireAuth, stockController.kardex);
router.get('/', requireAuth, stockController.listBalances);

export default router;
