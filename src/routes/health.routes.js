/**
 * @file /src/routes/health.routes.js
 * @description Enrutador para /health. Mapea únicamente el verbo HTTP GET hacia
 * el controlador de salud sin contener lógica de negocio.
 */

import { Router } from 'express';
import healthController from '../controllers/health.controller.js';

const router = Router();

router.get('/', healthController.check);

export default router;
