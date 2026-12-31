/**
 * @file /src/middleware/rateLimiter.js
 * @description Rate limiter específico para endpoints de auth.
 * Solo se activa en producción (en desarrollo es pass-through).
 */

import rateLimit from 'express-rate-limit';
import env from '../config/env.js';

export const authRateLimiter =
  env.NODE_ENV === 'production'
    ? rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 10,
        standardHeaders: true,
        legacyHeaders: false,
        message: {
          code: 'RATE_LIMITED',
          message: 'Demasiados intentos. Intenta de nuevo en 15 minutos.',
        },
      })
    : (_req, _res, next) => next();

export default authRateLimiter;
