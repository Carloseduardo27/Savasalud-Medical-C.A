/**
 * @file /public/js/views/components/toast.view.js
 * @description Vista de notificaciones toast. Solo renderiza.
 * El controller llama a toast.success/error/warning/info.
 */

import { h } from '../../utils/dom.js';

const CONTAINER_ID = 'toasts';
const DEFAULT_DURATION = 4000;

/**
 * @param {string} message
 * @param {'success'|'error'|'warning'|'info'} [type]
 * @param {number} [duration]  ms, 0 = no auto-cierre
 * @returns {(() => void) | undefined} función para cerrar manualmente
 */
const show = (message, type = 'info', duration = DEFAULT_DURATION) => {
  const root = document.getElementById(CONTAINER_ID);
  if (!root) return;

  const close = () => {
    if (el.parentNode) el.parentNode.removeChild(el);
  };

  const el = h('div', { class: `toast toast--${type}`, role: 'status' }, [
    h('span', {}, [String(message)]),
    h(
      'button',
      {
        class: 'toast__close',
        type: 'button',
        'aria-label': 'Cerrar notificación',
        onClick: close,
      },
      ['×'],
    ),
  ]);

  root.appendChild(el);

  if (duration > 0) {
    setTimeout(close, duration);
  }
  return close;
};

export const toast = {
  success: (msg, dur) => show(msg, 'success', dur),
  error: (msg, dur) => show(msg, 'error', dur ?? 6000),
  warning: (msg, dur) => show(msg, 'warning', dur),
  info: (msg, dur) => show(msg, 'info', dur),
};

export default toast;
