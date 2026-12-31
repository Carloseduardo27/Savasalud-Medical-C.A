/**
 * @file /src/routes/audit.routes.js
 * @description Enrutador de auditoría. Solo lectura (audit_log es inmutable).
 */

import { Router } from 'express';
import auditController from '../controllers/audit.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, auditController.list);
router.get('/:id', requireAuth, auditController.getById);

export default router;
