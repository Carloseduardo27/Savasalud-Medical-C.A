/**
 * @file /public/js/views/layout/sidebar.view.js
 * @description Vista del sidebar (menú de navegación principal + perfil).
 * Incluye bloque de usuario (avatar + nombre + rol) con dropdown menu
 * (Configuración / Seguridad / Cerrar sesión). Soporte móvil/desktop colapsable.
 */

import { h, clear } from '../../utils/dom.js';
import { createIcon } from '../../utils/icons.js';
import router from '../../core/router.js';

const COLLAPSE_STORAGE_KEY = 'if_sidebar_collapsed';
const DESKTOP_BREAKPOINT = 768;

const NAV_GROUPS = [
  {
    title: null,
    items: [
      { label: 'Inicio', hash: '#/', icon: 'home' },
      { label: 'Dashboard', hash: '#/dashboard', icon: 'barChart' },
    ],
  },
  {
    title: 'Catálogo',
    items: [
      { label: 'Productos', hash: '#/products', icon: 'package' },
      { label: 'Proveedores', hash: '#/suppliers', icon: 'truck' },
      { label: 'Clientes', hash: '#/customers', icon: 'users' },
    ],
  },
  {
    title: 'Operaciones',
    items: [
      { label: 'Compras', hash: '#/purchases', icon: 'receipt' },
      { label: 'Ventas', hash: '#/sales', icon: 'trendingUp' },
    ],
  },
  {
    title: 'Control',
    items: [
      { label: 'Stock', hash: '#/stock', icon: 'barChart' },
      { label: 'Reorden', hash: '#/stock/reorder', icon: 'refresh' },
      { label: 'Auditoría', hash: '#/audit', icon: 'shieldCheck' },
      { label: 'Reportes', hash: '#/reports', icon: 'barChart' },
    ],
  },
];

// ============================================================
// Helpers
// ============================================================

const resolveActiveHash = () => {
  const current = `#${router.currentRoute().path}`;
  let bestMatch = null;

  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      const matches =
        item.hash === '#/'
          ? current === '#/'
          : current === item.hash || current.startsWith(`${item.hash}/`);

      if (matches && (!bestMatch || item.hash.length > bestMatch.length)) {
        bestMatch = item.hash;
      }
    }
  }
  return bestMatch;
};

const isDesktop = () => window.innerWidth >= DESKTOP_BREAKPOINT;

const closeMobileDrawer = () => {
  document.getElementById('sidebar')?.classList.remove('is-open');
  document.getElementById('sidebar-backdrop')?.classList.remove('is-open');
};

const ensureBackdrop = () => {
  const app = document.getElementById('app');
  if (!app) return null;

  let backdrop = document.getElementById('sidebar-backdrop');
  if (!backdrop) {
    backdrop = h('div', {
      id: 'sidebar-backdrop',
      class: 'sidebar-backdrop',
      'aria-hidden': 'true',
      onClick: closeMobileDrawer,
    });
    app.appendChild(backdrop);
  }
  return backdrop;
};

const restoreCollapsedState = () => {
  const app = document.getElementById('app');
  if (!app) return;
  try {
    const collapsed = localStorage.getItem(COLLAPSE_STORAGE_KEY) === 'true';
    app.classList.toggle('is-sidebar-collapsed', collapsed);
  } catch {
    // localStorage no disponible
  }
};

/**
 * Genera iniciales a partir del nombre o email (máx 2 chars).
 * Ej: "Tu Nombre" → "TN", "admin@ejemplo.com" → "AD"
 */
const getInitials = (user) => {
  const source = String(user?.nombre || user?.email || '?').trim();
  if (!source) return '?';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

// ============================================================
// Profile block + dropdown
// ============================================================

/**
 * Renderiza el bloque de perfil con su dropdown menu.
 * @param {{ user: object, onLogout?: () => void }} opts
 * @returns {HTMLElement}
 */
const renderProfileBlock = ({ user, onLogout }) => {
  const name = user.nombre || user.email || 'Usuario';
  const email = user.email || '';
  const role = user.rol || 'usuario';
  const initials = getInitials(user);

  // ---- Trigger button ----
  const triggerBtn = h(
    'button',
    {
      type: 'button',
      class: 'sidebar-profile__trigger',
      title: `${name} (${role})`,
      'aria-haspopup': 'menu',
      'aria-expanded': 'false',
    },
    [
      h('span', { class: 'sidebar-profile__avatar', 'aria-hidden': 'true' }, [
        initials,
      ]),
      h('span', { class: 'sidebar-profile__info' }, [
        h('span', { class: 'sidebar-profile__name' }, [name]),
        h('span', { class: 'sidebar-profile__role' }, [role]),
      ]),
      h('span', { class: 'sidebar-profile__chevron', 'aria-hidden': 'true' }, [
        createIcon('chevronUp', { size: 14 }),
      ]),
    ],
  );

  // ---- Menu items ----
  const menuItems = [
    {
      label: 'Configuración',
      icon: 'settings',
      onClick: () => {
        closeMenu();
        router.navigate('/settings');
      },
    },
    {
      label: 'Seguridad',
      icon: 'shieldCheck',
      onClick: () => {
        closeMenu();
        router.navigate('/change-password');
      },
    },
    {
      label: 'Cerrar sesión',
      icon: 'logOut',
      danger: true,
      onClick: async () => {
        closeMenu();
        if (typeof onLogout === 'function') await onLogout();
      },
    },
  ];

  const menuEl = h(
    'div',
    {
      class: 'sidebar-profile__menu',
      role: 'menu',
      'aria-hidden': 'true',
    },
    [
      h(
        'div',
        { class: 'sidebar-profile__menu-header' },
        [
          h('span', { class: 'sidebar-profile__menu-header__name' }, [name]),
          email
            ? h('span', { class: 'sidebar-profile__menu-header__email' }, [
                email,
              ])
            : null,
        ].filter(Boolean),
      ),
      ...menuItems.map((item) =>
        h(
          'button',
          {
            type: 'button',
            class: `sidebar-profile__menu-item${item.danger ? ' sidebar-profile__menu-item--danger' : ''}`,
            role: 'menuitem',
            onClick: item.onClick,
          },
          [createIcon(item.icon, { size: 16 }), h('span', {}, [item.label])],
        ),
      ),
    ],
  );
  menuEl.setAttribute('inert', '');

  const container = h(
    'div',
    { class: 'sidebar-profile', dataset: { open: 'false' } },
    [triggerBtn, menuEl],
  );

  // ---- Open/close logic ----
  const onDocClick = (e) => {
    if (!container.contains(e.target)) closeMenu();
  };
  const onDocKey = (e) => {
    if (e.key === 'Escape') closeMenu();
  };

  function openMenu() {
    container.dataset.open = 'true';
    triggerBtn.setAttribute('aria-expanded', 'true');
    menuEl.removeAttribute('inert');
    menuEl.setAttribute('aria-hidden', 'false');
    document.addEventListener('click', onDocClick, true);
    document.addEventListener('keydown', onDocKey);
  }

  function closeMenu() {
    if (container.dataset.open !== 'true') return;
    container.dataset.open = 'false';
    triggerBtn.setAttribute('aria-expanded', 'false');
    menuEl.setAttribute('inert', '');
    menuEl.setAttribute('aria-hidden', 'true');
    document.removeEventListener('click', onDocClick, true);
    document.removeEventListener('keydown', onDocKey);
  }

  triggerBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (container.dataset.open === 'true') closeMenu();
    else openMenu();
  });

  return container;
};

// ============================================================
// Toggle sidebar
// ============================================================

export const toggleSidebar = () => {
  if (isDesktop()) {
    const app = document.getElementById('app');
    if (!app) return;
    const isCollapsed = app.classList.toggle('is-sidebar-collapsed');
    try {
      localStorage.setItem(COLLAPSE_STORAGE_KEY, String(isCollapsed));
    } catch {
      // ignorar
    }
  } else {
    const sidebar = document.getElementById('sidebar');
    const backdrop = ensureBackdrop();
    if (!sidebar) return;
    const willOpen = !sidebar.classList.contains('is-open');
    sidebar.classList.toggle('is-open', willOpen);
    backdrop?.classList.toggle('is-open', willOpen);
  }
};

// ============================================================
// Main render
// ============================================================

/**
 * @param {{ user?: object, onLogout?: () => void }} [opts]
 */
export const renderSidebar = (opts = {}) => {
  const root = document.getElementById('sidebar');
  if (!root) return;

  restoreCollapsedState();
  ensureBackdrop();
  closeMobileDrawer();
  clear(root);

  const user = opts.user || null;
  const onLogout = typeof opts.onLogout === 'function' ? opts.onLogout : null;
  const activeHash = resolveActiveHash();

  // ---- Brand ----
  const brand = h(
    'a',
    {
      href: '#/',
      class: 'sidebar-brand',
      title: 'Inventario Fiscal',
      onClick: closeMobileDrawer,
    },
    [
      h('span', { class: 'sidebar-brand__emblem', 'aria-hidden': 'true' }, [
        createIcon('brand', { size: 18, strokeWidth: 2 }),
      ]),
      h('span', { class: 'sidebar-brand__text' }, [
        h('span', { class: 'sidebar-brand__name' }, ['Inventario Fiscal']),
        h('span', { class: 'sidebar-brand__sub' }, ['Control y Auditoría']),
      ]),
    ],
  );

  // ---- Nav sections ----
  const sections = NAV_GROUPS.map((group) =>
    h('div', { class: 'sidebar-section' }, [
      group.title
        ? h('p', { class: 'sidebar-section__title' }, [group.title])
        : null,
      h(
        'ul',
        { class: 'sidebar-list' },
        group.items.map((item) => {
          const active = item.hash === activeHash;
          return h('li', {}, [
            h(
              'a',
              {
                href: item.hash,
                title: item.label,
                class: `sidebar-link${active ? ' sidebar-link--active' : ''}`,
                'aria-current': active ? 'page' : null,
                onClick: closeMobileDrawer,
              },
              [
                h(
                  'span',
                  { class: 'sidebar-link__icon', 'aria-hidden': 'true' },
                  [createIcon(item.icon, { size: 18 })],
                ),
                h('span', { class: 'sidebar-link__label' }, [item.label]),
              ],
            ),
          ]);
        }),
      ),
    ]),
  );

  const nav = h(
    'nav',
    { class: 'sidebar-nav', 'aria-label': 'Menú principal' },
    sections,
  );

  // ---- Profile block ----
  const profileBlock = user ? renderProfileBlock({ user, onLogout }) : null;

  // ---- Append ----
  root.appendChild(brand);
  root.appendChild(nav);
  if (profileBlock) root.appendChild(profileBlock);
};

export default renderSidebar;
