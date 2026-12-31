/**
 * @file /src/routes/auth.routes.js
 * @description Enrutador de autenticación. Mapea URL + verbo → método del
 * controlador, con middlewares transversales de auth y rate limiting.
 */

import { Router } from 'express';
import authController from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import authRateLimiter from '../middleware/rateLimiter.js';

const router = Router();

router.post('/login', authRateLimiter, authController.login);
router.post('/logout', authController.logout);
router.get('/me', requireAuth, authController.me);
router.post('/forgot-password', authRateLimiter, authController.forgotPassword);
router.post('/reset-password', authRateLimiter, authController.resetPassword);
router.post('/change-password', requireAuth, authController.changePassword);

export default router;
