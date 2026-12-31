/**
 * @file /public/js/core/sync.js
 * @description Placeholder documentado para el motor de sincronización
 * offline-first (Fase 6). En Fase 5 el frontend es online-only.
 *
 * Interfaz prevista para Fase 6:
 *  - queue(op, payload)     → encola una operación (POST/PATCH) offline
 *  - process()              → procesa la cola cuando vuelve la red
 *  - isOnline()             → estado de conectividad
 */

export const isOnline = () => navigator.onLine !== false;

export const queue = async (_op, _payload) => {
  console.warn('[sync] queue() no implementado (Fase 6)');
  return null;
};

export const process = async () => {
  return { processed: 0, failed: 0 };
};

export const sync = { isOnline, queue, process };
export default sync;
