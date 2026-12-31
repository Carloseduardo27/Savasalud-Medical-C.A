/**
 * @file /public/js/views/catalog/supplierDetail.view.js
 * @description Vista de detalle de proveedor. Solo renderiza.
 */

import { h, clear } from '../../utils/dom.js';
import { formatDateTime } from '../../utils/format.js';

/**
 * @param {HTMLElement} mount
 * @param {{
 *   supplier: object,
 *   onEdit?: () => void,
 *   onBack?: () => void,
 *   onDelete?: () => Promise<void>
 * }} opts
 */
export const renderSupplierDetail = (mount, opts = {}) => {
  clear(mount);
  const s = opts.supplier;

  const header = h('div', { class: 'page-header' }, [
    h('h1', { class: 'page-title' }, [s.legal_name || `Proveedor #${s.id}`]),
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

  const estadoBadge = s.active
    ? h('span', { class: 'badge badge--success' }, ['Activo'])
    : h('span', { class: 'badge badge--neutral' }, ['Inactivo']);

  const infoCard = h('div', { class: 'card' }, [
    h('div', { class: 'card__header' }, [
      h('h2', { class: 'card__title' }, ['Datos del proveedor']),
    ]),
    h('div', { class: 'fiscal-block__grid' }, [
      fieldItem('Razón social', s.legal_name),
      fieldItem('RIF', s.rif),
      fieldItem('Email', s.email || '—'),
      fieldItem('Teléfono', s.phone || '—'),
      fieldItem('Persona de contacto', s.contact_name || '—'),
      fieldItem('Estado', estadoBadge),
    ]),
    s.address
      ? h('div', { style: { marginTop: '1rem' } }, [
          h('span', { class: 'fiscal-block__label' }, ['Dirección']),
          h('p', { style: { margin: '0.25rem 0 0 0' } }, [s.address]),
        ])
      : null,
    h(
      'p',
      { class: 'form-hint', style: { marginTop: '1rem' } },
      [
        s.created_at ? `Creado: ${formatDateTime(s.created_at)}` : null,
        s.updated_at ? ` · Actualizado: ${formatDateTime(s.updated_at)}` : null,
      ].filter(Boolean),
    ),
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

export default renderSupplierDetail;
