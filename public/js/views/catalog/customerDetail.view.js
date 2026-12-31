/**
 * @file /public/js/views/catalog/customerDetail.view.js
 * @description Vista de detalle de cliente. Solo renderiza.
 * Nota: customers solo tienen created_at (no updated_at) en el schema.
 */

import { h, clear } from '../../utils/dom.js';
import { formatDateTime } from '../../utils/format.js';

/**
 * @param {HTMLElement} mount
 * @param {{
 *   customer: object,
 *   onEdit?: () => void,
 *   onBack?: () => void,
 *   onDelete?: () => Promise<void>
 * }} opts
 */
export const renderCustomerDetail = (mount, opts = {}) => {
  clear(mount);
  const c = opts.customer;

  const header = h('div', { class: 'page-header' }, [
    h('h1', { class: 'page-title' }, [c.name || `Cliente #${c.id}`]),
    h('div', { class: 'page-actions' }, [
      h(
        'button',
        {
          class: 'btn btn--ghost',
          type: 'button',
          onClick: () => opts.onBack?.(),
        },
        ['← Volver'],
      ),
      h(
        'button',
        {
          class: 'btn btn--primary',
          type: 'button',
          onClick: () => opts.onEdit?.(),
        },
        ['Editar'],
      ),
      h(
        'button',
        {
          class: 'btn btn--danger',
          type: 'button',
          onClick: () => opts.onDelete?.(),
        },
        ['Eliminar'],
      ),
    ]),
  ]);

  const estadoBadge = c.active
    ? h('span', { class: 'badge badge--success' }, ['Activo'])
    : h('span', { class: 'badge badge--neutral' }, ['Inactivo']);

  const infoCard = h('div', { class: 'card' }, [
    h('div', { class: 'card__header' }, [
      h('h2', { class: 'card__title' }, ['Datos del cliente']),
    ]),
    h('div', { class: 'fiscal-block__grid' }, [
      fieldItem('Nombre', c.name),
      fieldItem('RIF', c.rif || '—'),
      fieldItem('Email', c.email || '—'),
      fieldItem('Teléfono', c.phone || '—'),
      fieldItem('Estado', estadoBadge),
    ]),
    c.address
      ? h('div', { style: { marginTop: '1rem' } }, [
          h('span', { class: 'fiscal-block__label' }, ['Dirección']),
          h('p', { style: { margin: '0.25rem 0 0 0' } }, [c.address]),
        ])
      : null,
    c.created_at
      ? h('p', { class: 'form-hint', style: { marginTop: '1rem' } }, [
          `Creado: ${formatDateTime(c.created_at)}`,
        ])
      : null,
  ]);

  mount.appendChild(h('div', { class: 'page' }, [header, infoCard]));
};

const fieldItem = (label, value) =>
  h('div', { class: 'fiscal-block__item' }, [
    h('span', { class: 'fiscal-block__label' }, [label]),
    typeof value === 'string'
      ? h('span', { class: 'fiscal-block__value' }, [value])
      : value,
  ]);

export default renderCustomerDetail;
