/**
 * @file /public/js/views/auth/_authLayout.js
 * @description Helpers UI compartidos para las vistas de autenticación.
 * Solo renderizado DOM (sin fetch). Mantiene coherencia visual con el sidebar.
 */

import { h } from '../../utils/dom.js';
import { createIcon } from '../../utils/icons.js';

const AUTH_FEATURES = [
  {
    icon: 'shieldCheck',
    text: 'Blindaje fiscal e inmutabilidad en compras',
  },
  {
    icon: 'layers',
    text: 'Control de inventario y costeo PEPS (FIFO)',
  },
  {
    icon: 'receipt',
    text: 'Trazabilidad y auditoría completa por usuario',
  },
];

/**
 * Envuelve el formulario en el shell split-screen de autenticación.
 * @param {{
 *   badge?: string,
 *   badgeIcon?: string,
 *   title: string,
 *   subtitle?: string,
 *   content: Array<Node|null|false>,
 *   footerNote?: string | Node
 * }} opts
 * @returns {HTMLElement}
 */
export const renderAuthShell = (opts) => {
  const aside = h(
    'aside',
    { class: 'auth-aside', 'aria-label': 'Información del sistema' },
    [
      h('div', { class: 'auth-aside__brand' }, [
        h('span', { class: 'auth-aside__emblem', 'aria-hidden': 'true' }, [
          createIcon('brand', { size: 20, strokeWidth: 2 }),
        ]),
        h('div', {}, [
          h('span', { class: 'auth-aside__name' }, ['Inventario Fiscal']),
          h('span', { class: 'auth-aside__sub' }, ['Control y Auditoría']),
        ]),
      ]),
      h('div', { class: 'auth-aside__body' }, [
        h('h2', { class: 'auth-aside__headline' }, [
          'Gestión contable con respaldo fiscal.',
        ]),
        h('p', { class: 'auth-aside__desc' }, [
          'Administra catálogo, compras facturadas, ventas PEPS y auditoría operativa desde un solo lugar.',
        ]),
        h(
          'ul',
          { class: 'auth-features' },
          AUTH_FEATURES.map((f) =>
            h('li', { class: 'auth-features__item' }, [
              h(
                'span',
                { class: 'auth-features__icon', 'aria-hidden': 'true' },
                [createIcon(f.icon, { size: 16 })],
              ),
              h('span', {}, [f.text]),
            ]),
          ),
        ),
      ]),
      h('div', { class: 'auth-aside__footer' }, [
        h('span', {}, ['Sistema Administrativo · v0.1.0']),
        h('span', {
          class: 'sidebar-footer__dot',
          title: 'Sistema operativo',
          'aria-hidden': 'true',
        }),
      ]),
    ],
  );

  const headerChildren = [
    opts.badge
      ? h('span', { class: 'auth-card__badge' }, [
          opts.badgeIcon ? createIcon(opts.badgeIcon, { size: 13 }) : null,
          opts.badge,
        ])
      : null,
    h('h1', { class: 'auth-card__title' }, [opts.title]),
    opts.subtitle
      ? h('p', { class: 'auth-card__subtitle' }, [opts.subtitle])
      : null,
  ].filter(Boolean);

  const cardChildren = [
    h('div', { class: 'auth-card__header' }, headerChildren),
    ...opts.content.filter(Boolean),
    opts.footerNote
      ? h('div', { class: 'auth-card__footer' }, [
          typeof opts.footerNote === 'string'
            ? h('p', { class: 'auth-card__note' }, [opts.footerNote])
            : opts.footerNote,
        ])
      : null,
  ].filter(Boolean);

  const main = h('section', { class: 'auth-main' }, [
    h('div', { class: 'auth-card' }, cardChildren),
  ]);

  return h('div', { class: 'auth-shell' }, [aside, main]);
};

/**
 * Crea un input con ícono izquierdo integrado.
 * @param {string} iconName
 * @param {Record<string, unknown>} inputAttrs
 * @returns {{ wrapper: HTMLElement, input: HTMLInputElement }}
 */
export const createIconInput = (iconName, inputAttrs) => {
  const input = h('input', { class: 'form-input', ...inputAttrs });
  const wrapper = h('div', { class: 'input-group' }, [
    h('span', { class: 'input-group__icon', 'aria-hidden': 'true' }, [
      createIcon(iconName, { size: 17 }),
    ]),
    input,
  ]);
  return { wrapper, input };
};

/**
 * Crea un input de contraseña con ícono izquierdo y botón mostrar/ocultar.
 * @param {Record<string, unknown>} inputAttrs
 * @returns {{ wrapper: HTMLElement, input: HTMLInputElement }}
 */
export const createPasswordInput = (inputAttrs) => {
  const input = h('input', {
    class: 'form-input',
    type: 'password',
    ...inputAttrs,
  });

  const toggleBtn = h(
    'button',
    {
      class: 'input-group__action',
      type: 'button',
      'aria-label': 'Mostrar contraseña',
      'aria-pressed': 'false',
      title: 'Mostrar contraseña',
      onClick: () => {
        const isHidden = input.type === 'password';
        input.type = isHidden ? 'text' : 'password';
        toggleBtn.setAttribute('aria-pressed', String(isHidden));
        toggleBtn.setAttribute(
          'aria-label',
          isHidden ? 'Ocultar contraseña' : 'Mostrar contraseña',
        );
        toggleBtn.setAttribute(
          'title',
          isHidden ? 'Ocultar contraseña' : 'Mostrar contraseña',
        );
        while (toggleBtn.firstChild)
          toggleBtn.removeChild(toggleBtn.firstChild);
        toggleBtn.appendChild(
          createIcon(isHidden ? 'eyeOff' : 'eye', { size: 17 }),
        );
      },
    },
    [createIcon('eye', { size: 17 })],
  );

  const wrapper = h('div', { class: 'input-group input-group--has-action' }, [
    h('span', { class: 'input-group__icon', 'aria-hidden': 'true' }, [
      createIcon('lock', { size: 17 }),
    ]),
    input,
    toggleBtn,
  ]);

  return { wrapper, input };
};

/**
 * Crea un banner de error inline accesible.
 * @returns {{ el: HTMLElement, setError: (msg: string) => void }}
 */
export const createAuthAlert = () => {
  const textNode = h('span', {}, ['']);
  const el = h('div', { class: 'auth-alert', role: 'alert' }, [
    h('span', { class: 'auth-alert__icon', 'aria-hidden': 'true' }, [
      createIcon('alertCircle', { size: 17 }),
    ]),
    textNode,
  ]);
  el.setAttribute('hidden', '');

  const setError = (msg) => {
    if (msg) {
      textNode.textContent = msg;
      el.removeAttribute('hidden');
    } else {
      textNode.textContent = '';
      el.setAttribute('hidden', '');
    }
  };

  return { el, setError };
};

/**
 * Lista en vivo con las 3 reglas de fortaleza de contraseña.
 * @returns {{ el: HTMLElement, update: (value: string) => void }}
 */
export const createPasswordRules = () => {
  const rules = [
    { label: 'Mínimo 8 caracteres', test: (v) => v.length >= 8 },
    { label: 'Al menos una letra', test: (v) => /[A-Za-z]/.test(v) },
    { label: 'Al menos un número', test: (v) => /\d/.test(v) },
  ];

  const items = rules.map((r) => {
    const li = h('li', { class: 'password-rules__item' }, [
      h('span', { class: 'password-rules__icon', 'aria-hidden': 'true' }, [
        createIcon('checkCircle', { size: 14 }),
      ]),
      h('span', {}, [r.label]),
    ]);
    return { li, test: r.test };
  });

  const el = h(
    'ul',
    { class: 'password-rules', 'aria-label': 'Requisitos de contraseña' },
    items.map((it) => it.li),
  );

  const update = (value) => {
    const v = String(value || '');
    for (const item of items) {
      item.li.classList.toggle('is-met', item.test(v));
    }
  };

  return { el, update };
};
