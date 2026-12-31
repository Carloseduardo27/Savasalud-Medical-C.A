/**
 * @file /public/js/views/components/modal.view.js
 * @description Vista de modal genérico. Solo renderiza y gestiona apertura.
 * El controller decide qué botones y qué hacen.
 */

import { h, clear } from '../../utils/dom.js';

const ROOT_ID = 'modal-root';

/**
 * Abre un modal.
 * @param {{
 *   title: string,
 *   body: Node|string,
 *   actions?: Array<{ label: string, variant?: string, onClick?: Function, closeOnClick?: boolean }>,
 *   onClose?: Function
 * }} opts
 * @returns {{ close: () => void }}
 */
export const openModal = (opts) => {
  const root = document.getElementById(ROOT_ID);
  if (!root) throw new Error('modal-root no encontrado');

  clear(root);
  root.classList.add('is-open');

  let onBackdrop = null;
  let onKey = null;

  const close = () => {
    if (onBackdrop) root.removeEventListener('click', onBackdrop);
    if (onKey) document.removeEventListener('keydown', onKey);
    root.classList.remove('is-open');
    clear(root);
    if (typeof opts.onClose === 'function') opts.onClose();
  };

  const bodyNode =
    opts.body instanceof Node
      ? opts.body
      : h('p', {}, [String(opts.body ?? '')]);

  const actions = (opts.actions || []).map((a) =>
    h(
      'button',
      {
        class: `btn ${a.variant ? `btn--${a.variant}` : 'btn--ghost'}`,
        type: 'button',
        onClick: () => {
          if (typeof a.onClick === 'function') a.onClick();
          if (a.closeOnClick !== false) close();
        },
      },
      [a.label],
    ),
  );

  const modal = h(
    'div',
    { class: 'modal', role: 'dialog', 'aria-modal': 'true' },
    [
      h('h2', { class: 'modal__title' }, [opts.title || '']),
      bodyNode,
      actions.length ? h('div', { class: 'modal__actions' }, actions) : null,
    ],
  );

  root.appendChild(modal);

  onBackdrop = (e) => {
    if (e.target === root) close();
  };
  root.addEventListener('click', onBackdrop);

  onKey = (e) => {
    if (e.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKey);

  return { close };
};

/**
 * Modal de confirmación (promesa).
 * @param {{ title?: string, message: string, confirmLabel?: string, cancelLabel?: string, danger?: boolean }} opts
 * @returns {Promise<boolean>}
 */
export const confirmModal = (opts) =>
  new Promise((resolve) => {
    let resolved = false;
    const done = (v) => {
      if (resolved) return;
      resolved = true;
      resolve(v);
    };
    openModal({
      title: opts.title || 'Confirmar',
      body: opts.message,
      actions: [
        {
          label: opts.cancelLabel || 'Cancelar',
          variant: 'ghost',
          onClick: () => done(false),
        },
        {
          label: opts.confirmLabel || 'Confirmar',
          variant: opts.danger ? 'danger' : 'primary',
          onClick: () => done(true),
        },
      ],
      onClose: () => done(false),
    });
  });

export const modal = { open: openModal, confirm: confirmModal };
export default modal;
