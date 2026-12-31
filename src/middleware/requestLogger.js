/**
 * @file /src/middleware/requestLogger.js
 * @description Asigna req.id y registra cada request con pino al finalizar.
 */

import crypto from 'node:crypto';
import pino from 'pino';
import env from '../config/env.js';

const logger = pino({ level: env.LOG_LEVEL });

export const requestLogger = (req, res, next) => {
  const startNs = process.hrtime.bigint();
  req.id = req.headers['x-request-id'] || crypto.randomUUID();

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startNs) / 1e6;
    logger.info(
      {
        requestId: req.id,
        method: req.method,
        url: req.originalUrl,
        status: res.statusCode,
        durationMs: Number(durationMs.toFixed(2)),
        ip: req.ip,
        userId: req.user?.id ?? null,
      },
      'HTTP request',
    );
  });

  next();
};

export default requestLogger;
