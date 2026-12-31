/**
 * @file /public/js/views/audit/auditDetail.view.js
 * @description Vista de detalle de un registro de auditoría. Muestra
 * metadatos + diff (objeto JSON parseado del JSONB).
 */

import { h, clear } from '../../utils/dom.js';
import { formatDateTime } from '../../utils/format.js';

const getActionBadge = (action) => {
  const a = String(action || '').toLowerCase();
  if (a.includes('create') || a.includes('login')) return 'badge--success';
  if (a.includes('delete')) return 'badge--danger';
  if (a.includes('lock')) return 'badge--warning';
  if (
    a.includes('update') ||
    a.includes('change') ||
    a.includes('reset') ||
    a.includes('forgot')
  )
    return 'badge--info';
  return 'badge--neutral';
};

const fieldItem = (label, value) =>
  h('div', { class: 'fiscal-block__item' }, [
    h('span', { class: 'fiscal-block__label' }, [label]),
    typeof value === 'string' || typeof value === 'number'
      ? h('span', { class: 'fiscal-block__value' }, [String(value)])
      : value,
  ]);

export const renderAuditDetail = (mount, opts = {}) => {
  clear(mount);
  const a = opts.audit || {};

  const badgeClass = getActionBadge(a.action);
  const userName =
    a.user?.nombre || a.user?.email || `User #${a.user_id ?? '?'}`;

  // Header
  const header = h('div', { class: 'page-header' }, [
    h('h1', { class: 'page-title' }, [`Auditoría #${a.id ?? '?'}`]),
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
    ]),
  ]);

  // Info card
  const infoCard = h('div', { class: 'card' }, [
    h('div', { class: 'card__header' }, [
      h('h2', { class: 'card__title' }, ['Metadatos']),
    ]),
    h('div', { class: 'fiscal-block__grid' }, [
      fieldItem('ID', `#${a.id ?? '?'}`),
      fieldItem('Fecha', formatDateTime(a.created_at)),
      fieldItem('Usuario', userName),
      h('div', { class: 'fiscal-block__item' }, [
        h('span', { class: 'fiscal-block__label' }, ['Acción']),
        h('span', { class: `badge ${badgeClass}` }, [a.action || '?']),
      ]),
      fieldItem('Tipo de entidad', a.entity_type || '—'),
      fieldItem('ID entidad', a.entity_id ?? '—'),
      fieldItem('IP', a.ip_address || '—'),
    ]),
  ]);

  // Diff card
  const diffCard = h('div', { class: 'card' }, [
    h('div', { class: 'card__header' }, [
      h('h2', { class: 'card__title' }, ['Cambios (diff)']),
    ]),
    renderDiff(a.diff),
  ]);

  mount.appendChild(h('div', { class: 'page' }, [header, infoCard, diffCard]));
};

const renderDiff = (diff) => {
  if (!diff || typeof diff !== 'object' || Object.keys(diff).length === 0) {
    return h('div', { class: 'empty-state', style: { padding: '1.5rem' } }, [
      h('p', { class: 'empty-state__hint' }, [
        'Este evento no tiene cambios registrados.',
      ]),
    ]);
  }

  const json = JSON.stringify(diff, null, 2);
  return h(
    'pre',
    {
      style: {
        fontFamily: 'var(--font-mono)',
        fontSize: '0.75rem',
        background: 'var(--color-bg-subtle)',
        padding: '1rem',
        borderRadius: 'var(--radius-md)',
        overflow: 'auto',
        margin: 0,
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
        maxHeight: '500px',
      },
    },
    [json],
  );
};

export default renderAuditDetail;
