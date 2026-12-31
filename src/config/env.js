/**
 * @file /src/config/env.js
 * @description Carga y valida variables de entorno. Fail-fast si falta una obligatoria.
 */

import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config();

const VALID_NODE_ENVS = ['development', 'production'];
const VALID_LOG_LEVELS = [
  'fatal',
  'error',
  'warn',
  'info',
  'debug',
  'trace',
  'silent',
];
const SESSION_SECRET_MIN_LENGTH = 64;

export const loadEnv = (source = process.env) => {
  const missing = [];

  const nodeEnv = (source.NODE_ENV || 'development').trim();
  if (!VALID_NODE_ENVS.includes(nodeEnv)) {
    throw new Error(
      `[ENV] NODE_ENV inválido: "${nodeEnv}". Valores permitidos: ${VALID_NODE_ENVS.join(', ')}.`,
    );
  }

  const isPreviewContainer =
    Boolean(source.K_SERVICE) && nodeEnv === 'development';

  const rawPort =
    isPreviewContainer && source.PORT === '8080'
      ? '3000'
      : (source.PORT ?? '3000');
  const port = Number.parseInt(String(rawPort), 10);
  if (Number.isNaN(port) || port <= 0 || port > 65535) {
    throw new Error(
      `[ENV] PORT inválido: "${rawPort}". Debe ser un entero entre 1 y 65535.`,
    );
  }

  let databaseUrl = source.DATABASE_URL?.trim() || '';
  if (!databaseUrl) {
    if (isPreviewContainer && source.STRICT_ENV !== 'true') {
      console.warn(
        '[ENV] Advertencia: DATABASE_URL no configurada en contenedor de vista previa; /health responderá 503 degraded.',
      );
    } else {
      missing.push('DATABASE_URL (connection string de PostgreSQL)');
    }
  }

  let sessionSecret = source.SESSION_SECRET?.trim() || '';
  if (!sessionSecret) {
    if (isPreviewContainer && source.STRICT_ENV !== 'true') {
      sessionSecret = crypto.randomBytes(32).toString('hex');
      console.warn(
        '[ENV] Advertencia: SESSION_SECRET no configurada en contenedor de vista previa; usando clave efímera de desarrollo.',
      );
    } else {
      missing.push(
        'SESSION_SECRET (string aleatorio largo para firma de sesiones)',
      );
    }
  } else if (sessionSecret.length < SESSION_SECRET_MIN_LENGTH) {
    missing.push(
      `SESSION_SECRET (debe tener al menos ${SESSION_SECRET_MIN_LENGTH} caracteres)`,
    );
  }

  if (missing.length > 0) {
    throw new Error(
      `[ENV] Faltan variables de entorno obligatorias:\n  - ${missing.join('\n  - ')}\n` +
        'Copia .env.example a .env y configura los valores requeridos antes de iniciar.',
    );
  }

  const logLevel = (source.LOG_LEVEL || 'info').trim().toLowerCase();
  if (!VALID_LOG_LEVELS.includes(logLevel)) {
    throw new Error(
      `[ENV] LOG_LEVEL inválido: "${logLevel}". Valores permitidos: ${VALID_LOG_LEVELS.join(', ')}.`,
    );
  }

  const rawSmtpPort = source.SMTP_PORT || '587';
  const smtpPort = Number.parseInt(String(rawSmtpPort), 10);

  return Object.freeze({
    NODE_ENV: nodeEnv,
    PORT: port,
    DATABASE_URL: databaseUrl,
    SESSION_SECRET: sessionSecret,
    LOG_LEVEL: logLevel,
    IS_PREVIEW_CONTAINER: isPreviewContainer,
    SMTP_HOST: source.SMTP_HOST?.trim() || '',
    SMTP_PORT: Number.isNaN(smtpPort) ? 587 : smtpPort,
    SMTP_USER: source.SMTP_USER?.trim() || '',
    SMTP_PASS: source.SMTP_PASS?.trim() || '',
    SMTP_FROM: source.SMTP_FROM?.trim() || '',
    VAPID_PUBLIC_KEY: source.VAPID_PUBLIC_KEY?.trim() || '',
    VAPID_PRIVATE_KEY: source.VAPID_PRIVATE_KEY?.trim() || '',
    VAPID_SUBJECT: source.VAPID_SUBJECT?.trim() || 'mailto:admin@ejemplo.com',
  });
};

export const env = loadEnv();
export default env;
