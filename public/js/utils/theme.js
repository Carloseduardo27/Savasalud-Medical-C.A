/**
 * @file /public/js/utils/theme.js
 * @description Gestión de tema claro/oscuro. Persiste en localStorage.
 * Detecta prefers-color-scheme del sistema como default.
 */

import router from '../core/router.js';

const STORAGE_KEY = 'if_theme';

const getSystemTheme = () => {
  if (
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'light';
};

/**
 * Devuelve el tema actual: 'light' | 'dark'.
 * Prioridad: localStorage > prefers-color-scheme > 'light'.
 * @returns {'light'|'dark'}
 */
export const getTheme = () => {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === 'dark' || stored === 'light') return stored;
  return getSystemTheme();
};

/**
 * Aplica un tema y lo persiste.
 * @param {'light'|'dark'} theme
 */
export const setTheme = (theme) => {
  localStorage.setItem(STORAGE_KEY, theme);
  document.documentElement.dataset.theme = theme;
};

/**
 * Alterna el tema actual. Devuelve el nuevo tema.
 * @returns {'light'|'dark'}
 */
export const toggleTheme = () => {
  const current = getTheme();
  const next = current === 'dark' ? 'light' : 'dark';
  setTheme(next);
  return next;
};

/**
 * Inicializa el tema al arrancar la app.
 * Aplica el valor detectado/persistido a documentElement.
 */
export const initTheme = () => {
  const theme = getTheme();
  document.documentElement.dataset.theme = theme;
};

/**
 * Togglea tema y re-renderiza la vista actual (para regenerar charts).
 */
export const toggleThemeAndRerender = () => {
  toggleTheme();
  const mount = document.getElementById('view');
  if (mount) router.resolve(mount);
};

export const theme = {
  getTheme,
  setTheme,
  toggleTheme,
  initTheme,
  toggleThemeAndRerender,
};

export default theme;
