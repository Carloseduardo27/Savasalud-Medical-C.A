/**
 * @file /public/js/views/layout/header.view.js
 * @description Vista del header: toggle sidebar, título, tema.
 * Sin info de usuario ni logout (ahora viven en el profile block del sidebar).
 */

import { h, clear } from '../../utils/dom.js';
import { createIcon } from '../../utils/icons.js';

/**
 * @param {{
 *   title?: string,
 *   theme?: 'light' | 'dark',
 *   onToggleSidebar?: () => void,
 *   onToggleTheme?: () => void
 * }} opts
 */
export const renderHeader = (opts = {}) => {
  const root = document.getElementById('header');
  if (!root) return;

  clear(root);

  const left = h('div', { class: 'header-left' }, [
    h(
      'button',
      {
        class: 'btn btn--ghost btn--icon header-toggle',
        type: 'button',
        title: 'Alternar menú lateral',
        'aria-label': 'Alternar menú lateral',
        onClick: () => opts.onToggleSidebar?.(),
      },
      [createIcon('menu', { size: 18 })],
    ),
    h('span', { class: 'header-title' }, [opts.title || '']),
  ]);

  const isDark = opts.theme === 'dark';

  const right = h('div', { class: 'header-right' }, [
    h(
      'button',
      {
        class: 'btn btn--ghost btn--icon',
        type: 'button',
        title: isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro',
        'aria-label': isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro',
        onClick: () => opts.onToggleTheme?.(),
      },
      [isDark ? '☀️' : '🌙'],
    ),
  ]);

  root.appendChild(left);
  root.appendChild(right);
};

export default renderHeader;
