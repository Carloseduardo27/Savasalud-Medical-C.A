/**
 * @file /public/js/core/router.js
 * @description Enrutador hash. Registra rutas → { controller, view }.
 * Soporta params (:id), guards (beforeEach) y 404.
 */

const routes = [];
let beforeEachGuard = null;
let notFoundDef = null;
let currentCleanup = null;
let currentMatched = null;

/**
 * Convierte "/products/:id" en { regex, keys: ['id'] }.
 * @param {string} pattern
 */
const compilePattern = (pattern) => {
  const keys = [];
  const regexStr = pattern
    .split('/')
    .map((seg) => {
      if (seg.startsWith(':')) {
        keys.push(seg.slice(1));
        return '([^/]+)';
      }
      return seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    })
    .join('/');
  return { regex: new RegExp(`^${regexStr}/?$`), keys };
};

/**
 * Parsea el hash actual: "#/products/42?x=1" → { path: "/products/42", query: {x:"1"} }
 */
const parseHash = () => {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const [pathPart, queryPart = ''] = raw.split('?');
  const path = pathPart || '/';
  const query = {};
  if (queryPart) {
    for (const [k, v] of new URLSearchParams(queryPart)) query[k] = v;
  }
  return { path, query };
};

/**
 * Registra una ruta.
 * @param {string} pattern  ej: "/products/:id"
 * @param {{ controller: Function, view: Function, auth?: boolean, title?: string }} def
 */
export const register = (pattern, def) => {
  const { regex, keys } = compilePattern(pattern);
  routes.push({ pattern, regex, keys, def });
};

/** Registra la ruta 404. */
export const registerNotFound = (def) => {
  notFoundDef = def;
};

/** Registra un guard global: (to, from) => boolean | Promise<boolean>. */
export const beforeEach = (guard) => {
  beforeEachGuard = guard;
};

/** Navega a una ruta (cambia el hash). */
export const navigate = (path, query = null) => {
  let h = path.startsWith('/') ? path : `/${path}`;
  if (query && typeof query === 'object') {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (v === undefined || v === null || v === '') continue;
      params.append(k, String(v));
    }
    const qs = params.toString();
    if (qs) h += `?${qs}`;
  }
  window.location.hash = `#${h}`;
};

/** Devuelve la ruta actual: { path, query }. */
export const currentRoute = () => parseHash();

/**
 * Resuelve la ruta actual y ejecuta controller+view.
 * @param {HTMLElement} mountEl  Contenedor donde montar la vista
 */
export const resolve = async (mountEl) => {
  const { path, query } = parseHash();
  const from = currentMatched;
  let matched = null;

  for (const r of routes) {
    const m = path.match(r.regex);
    if (m) {
      const params = {};
      r.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
      matched = { def: r.def, params, path, query };
      break;
    }
  }

  if (!matched) {
    if (notFoundDef) matched = { def: notFoundDef, params: {}, path, query };
    else {
      mountEl.textContent = '404 — Ruta no encontrada';
      return;
    }
  }

  if (beforeEachGuard) {
    const result = await beforeEachGuard(matched, from);
    if (result === false) return;
  }

  if (typeof currentCleanup === 'function') {
    try {
      currentCleanup();
    } catch (e) {
      console.error(e);
    }
    currentCleanup = null;
  }

  currentMatched = matched;

  if (matched.def.title) {
    document.title = `${matched.def.title} — Inventario Fiscal`;
  }

  try {
    const cleanup = await matched.def.controller({
      view: matched.def.view,
      params: matched.params,
      query: matched.query,
      mount: mountEl,
    });
    if (typeof cleanup === 'function') currentCleanup = cleanup;
  } catch (err) {
    console.error('[router] error resolviendo ruta:', err);
    mountEl.textContent = 'Error cargando la vista. Revisa la consola.';
  }
};

/**
 * Arranca el router: escucha hashchange y resuelve inicial.
 * @param {HTMLElement} mountEl
 */
export const start = (mountEl) => {
  window.addEventListener('hashchange', () => resolve(mountEl));
  if (!window.location.hash) window.location.hash = '#/';
  resolve(mountEl);
};

export const router = {
  register,
  registerNotFound,
  beforeEach,
  navigate,
  currentRoute,
  resolve,
  start,
};

export default router;
