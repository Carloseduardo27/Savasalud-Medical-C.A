/**
 * @file /public/js/core/api.js
 * @description Cliente HTTP centralizado. Único punto del frontend que usa
 * fetch. Envía la cookie sid (HttpOnly) con credentials: 'include'.
 * Traduce errores del backend a ApiError con status/code/message/fields.
 */

/**
 * Error de API con metadatos del backend.
 */
export class ApiError extends Error {
  /**
   * @param {string} message
   * @param {{ status?: number, code?: string, fields?: Array<{field:string,message:string}>, details?: unknown }} [opts]
   */
  constructor(message, opts = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = opts.status ?? 0;
    this.code = opts.code ?? 'NETWORK_ERROR';
    this.fields = Array.isArray(opts.fields) ? opts.fields : [];
    this.details = opts.details ?? null;
  }
}

const DEFAULT_HEADERS = { 'Content-Type': 'application/json' };

/**
 * Realiza una petición a la API.
 * @param {string} method
 * @param {string} path
 * @param {{ body?: unknown, query?: Record<string, unknown>, signal?: AbortSignal }} [opts]
 * @returns {Promise<any>}
 */
const request = async (method, path, opts = {}) => {
  const { body, query, signal } = opts;

  let url = path.startsWith('/') ? path : `/${path}`;
  if (query && typeof query === 'object') {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (v === undefined || v === null || v === '') continue;
      params.append(k, String(v));
    }
    const qs = params.toString();
    if (qs) url += (url.includes('?') ? '&' : '?') + qs;
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      credentials: 'include',
      headers: body !== undefined ? DEFAULT_HEADERS : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError('No se pudo conectar con el servidor.', {
      status: 0,
      code: 'NETWORK_ERROR',
    });
  }

  if (response.status === 204) return null;

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');

  let payload = null;
  if (isJson) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const code = payload?.code || `HTTP_${response.status}`;
    const message = payload?.message || `Error HTTP ${response.status}`;
    const fields = Array.isArray(payload?.fields) ? payload.fields : [];
    const details = payload?.details ?? null;
    throw new ApiError(message, {
      status: response.status,
      code,
      fields,
      details,
    });
  }

  return payload;
};

export const api = {
  get: (path, opts) => request('GET', path, opts),
  post: (path, body, opts) => request('POST', path, { ...opts, body }),
  patch: (path, body, opts) => request('PATCH', path, { ...opts, body }),
  del: (path, opts) => request('DELETE', path, opts),
};

export default api;
