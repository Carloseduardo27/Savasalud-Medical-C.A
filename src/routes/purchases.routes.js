/**
 * @file /src/routes/purchases.routes.js
 * @description Enrutador de compras. Solo mapea URL → Controller.
 */

import { Router } from 'express';
import purchaseController from '../controllers/purchase.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.post('/', requireAuth, purchaseController.create);
router.get('/', requireAuth, purchaseController.list);
router.get('/:id/pdf', requireAuth, purchaseController.getPdf);
router.get('/:id', requireAuth, purchaseController.getById);

export default router;
