/**
 * @file /src/routes/sales.routes.js
 * @description Enrutador de ventas. Solo mapea URL → Controller.
 */

import { Router } from 'express';
import saleController from '../controllers/sale.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.post('/', requireAuth, saleController.create);
router.get('/', requireAuth, saleController.list);
router.get('/:id', requireAuth, saleController.getById);

export default router;
