/**
 * @file /public/js/views/settings/settings.view.js
 * @description Vista de Configuración. Solo renderiza. Muestra info de perfil
 * + versión. Placeholder para futuras expansiones (preferencias, etc).
 */

import { h, clear } from '../../utils/dom.js';
import { createIcon } from '../../utils/icons.js';

/**
 * @param {HTMLElement} mount
 * @param {{ user?: { email: string, nombre: string, rol: string } | null }} [opts]
 */
export const renderSettings = (mount, opts = {}) => {
  clear(mount);
  const user = opts.user || null;

  const header = h('div', { class: 'page-header' }, [
    h('h1', { class: 'page-title' }, ['Configuración']),
  ]);

  const profileCard = h('div', { class: 'card' }, [
    h('div', { class: 'card__header' }, [
      h('h2', { class: 'card__title' }, ['Perfil de usuario']),
    ]),
    user
      ? h('div', { class: 'profile-info-grid' }, [
          profileItem('Nombre', user.nombre || '—'),
          profileItem('Email', user.email || '—'),
          profileItem('Rol', user.rol || '—'),
        ])
      : h('p', { class: 'form-hint', style: { margin: 0 } }, [
          'No hay usuario cargado.',
        ]),
  ]);

  const aboutCard = h('div', { class: 'card' }, [
    h('div', { class: 'card__header' }, [
      h('h2', { class: 'card__title' }, ['Acerca de']),
    ]),
    h('div', { class: 'profile-info-grid' }, [
      profileItem('Aplicación', 'Inventario Fiscal PWA'),
      profileItem('Versión', 'v0.1.0'),
      profileItem('Modo', 'Blindaje Fiscal'),
    ]),
  ]);

  mount.appendChild(
    h('div', { class: 'page' }, [header, profileCard, aboutCard]),
  );
};

const profileItem = (label, value) =>
  h('div', { class: 'profile-info-item' }, [
    h('span', { class: 'profile-info-label' }, [label]),
    h('span', { class: 'profile-info-value' }, [String(value ?? '—')]),
  ]);

export default renderSettings;
