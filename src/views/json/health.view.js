/**
 * @file /src/views/json/health.view.js
 * @description Vista JSON de /health.
 */

export const healthView = {
  ok: () => ({
    status: 'ok',
    database: 'connected',
    timestamp: new Date().toISOString(),
    version: '0.1.0',
  }),
  degraded: () => ({
    status: 'degraded',
    database: 'disconnected',
  }),
};

export default healthView;
