/**
 * @file /src/models/errors/AppError.js
 * @description Error de dominio tipado. Los services lo lanzan con status,
 * code y details; el middleware errorHandler lo traduce a HTTP.
 */

export class AppError extends Error {
  /**
   * @param {string} message
   * @param {{ status?: number, code?: string, details?: unknown }} [options]
   */
  constructor(message, options = {}) {
    super(message);
    this.name = 'AppError';
    this.status = options.status ?? 500;
    this.code = options.code ?? 'INTERNAL_ERROR';
    if (options.details !== undefined) {
      this.details = options.details;
    }
  }
}

export default AppError;
