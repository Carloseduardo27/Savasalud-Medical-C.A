/**
 * @file /public/js/core/eventBus.js
 * @description Bus de eventos Pub/Sub para desacoplar controladores, vistas
 * y modelos. Sin DOM, sin fetch.
 */

const listeners = new Map();

/**
 * Suscribe un handler a un evento. Devuelve función de unsubscribe.
 * @param {string} event
 * @param {(payload: unknown) => void} handler
 * @returns {() => void}
 */
export const on = (event, handler) => {
  if (!listeners.has(event)) listeners.set(event, new Set());
  listeners.get(event).add(handler);
  return () => off(event, handler);
};

/**
 * Desuscribe un handler.
 * @param {string} event
 * @param {Function} handler
 */
export const off = (event, handler) => {
  const set = listeners.get(event);
  if (!set) return;
  set.delete(handler);
  if (set.size === 0) listeners.delete(event);
};

/**
 * Emite un evento. Los handlers se ejecutan síncronamente.
 * Un error en un handler no bloquea a los demás.
 * @param {string} event
 * @param {unknown} [payload]
 */
export const emit = (event, payload) => {
  const set = listeners.get(event);
  if (!set) return;
  for (const handler of set) {
    try {
      handler(payload);
    } catch (err) {
      console.error(`[eventBus] handler error en "${event}":`, err);
    }
  }
};

/** Limpia todos los listeners (útil para tests). */
export const clearAll = () => listeners.clear();

export const eventBus = { on, off, emit, clearAll };
export default eventBus;
