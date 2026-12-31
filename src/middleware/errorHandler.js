/**
 * @file /src/middleware/errorHandler.js
 * @description Manejo global de errores. Formato de respuesta consistente:
 *   { code, message, fields?, details? }
 */

import pino from 'pino';
import env from '../config/env.js';

const logger = pino({ level: env.LOG_LEVEL });

export const errorHandler = (err, req, res, _next) => {
  const status = Number.isInteger(err.status) ? err.status : 500;
  const isProduction = env.NODE_ENV === 'production';
  const requestId = req.id || req.headers['x-request-id'] || null;

  logger.error(
    {
      requestId,
      method: req.method,
      url: req.originalUrl,
      status,
      userId: req.user?.id ?? null,
      err: {
        name: err.name,
        message: err.message,
        code: err.code,
        stack: err.stack,
      },
    },
    'Error procesando solicitud HTTP',
  );

  if (res.headersSent) return;

  const responseBody = {
    code: err.code || 'INTERNAL_ERROR',
    message: isProduction
      ? status >= 500
        ? 'Error interno del servidor'
        : err.message || 'Solicitud inválida'
      : err.message || 'Error interno del servidor',
  };

  if (Array.isArray(err.details?.fields)) {
    responseBody.fields = err.details.fields;
  }

  // Detalles de negocio: se exponen en todos los entornos.
  // El stack trace solo se agrega en desarrollo.
  if (err.details !== undefined) {
    const safeDetails =
      typeof err.details === 'object' && err.details !== null
        ? err.details
        : { info: err.details };

    responseBody.details = isProduction
      ? safeDetails
      : { ...safeDetails, stack: err.stack };
  } else if (!isProduction) {
    responseBody.details = { stack: err.stack };
  }

  res.status(status).json(responseBody);
};

export default errorHandler;
