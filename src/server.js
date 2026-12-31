/**
 * @file /src/server.js
 * @description Punto de entrada Express. Seguridad, middlewares, PWA estática,
 * rutas API, verificación de BD y apagado controlado.
 */

import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import pino from 'pino';

import env from './config/env.js';
import { pool, query } from './config/db.js';
import requestLogger from './middleware/requestLogger.js';
import errorHandler from './middleware/errorHandler.js';
import healthRoutes from './routes/health.routes.js';
import authRoutes from './routes/auth.routes.js';
import catalogRoutes from './routes/catalog.routes.js'; 
import purchasesRoutes from './routes/purchases.routes.js';
import stockRoutes from './routes/stock.routes.js';
import salesRoutes from './routes/sales.routes.js';
import auditRoutes from './routes/audit.routes.js';
import reportsRoutes from './routes/reports.routes.js';


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.resolve(__dirname, '../public');

const logger = pino({ level: env.LOG_LEVEL });
const app = express();

app.set('trust proxy', 1);
app.use(helmet());
app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());
app.use(requestLogger);

if (env.NODE_ENV === 'production') {
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 500,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api', apiLimiter);
}

app.use(express.static(publicDir));
app.use('/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/catalog', catalogRoutes);
app.use('/api/purchases', purchasesRoutes);
app.use('/api/stock', stockRoutes);
app.use('/api/sales', salesRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/reports', reportsRoutes);
app.use(errorHandler);

let server;

const startServer = async () => {
  try {
    await query('SELECT 1');
    logger.info('Database connected');
  } catch (err) {
    if (env.IS_PREVIEW_CONTAINER) {
      logger.warn(
        { err: err.message },
        'Database not connected in preview container; starting server in degraded mode',
      );
    } else {
      logger.fatal({ err }, 'No se pudo conectar con PostgreSQL al iniciar');
      process.exit(1);
    }
  }

  server = app.listen(env.PORT, '0.0.0.0', () => {
    logger.info(`Server running on port ${env.PORT}`);
  });
};

const shutdown = async (signal) => {
  logger.info(
    { signal },
    'Señal recibida, cerrando servidor y pool de base de datos...',
  );
  const closeServer = () =>
    new Promise((resolve) => {
      if (!server) {
        resolve();
        return;
      }
      server.close(() => resolve());
    });

  try {
    await closeServer();
    if (pool) await pool.end();
    logger.info('Cierre limpio completado.');
    process.exit(0);
  } catch (err) {
    logger.error({ err }, 'Error durante el cierre controlado');
    process.exit(1);
  }
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

const isMainModule =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === __filename;
if (isMainModule) {
  startServer();
}

export default app;
export { startServer, shutdown };
