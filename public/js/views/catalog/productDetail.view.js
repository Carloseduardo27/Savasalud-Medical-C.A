/**
 * @file /public/js/views/catalog/productDetail.view.js
 * @description Vista de detalle de producto + presentaciones nested.
 * Presentaciones: lista + form de agregar + editar vía modal + eliminar.
 */

import { h, clear } from '../../utils/dom.js';
import { formatNumber, formatDateTime } from '../../utils/format.js';
import { humanizeError } from '../../utils/validators.js';
import { openModal } from '../components/modal.view.js';

/**
 * @param {HTMLElement} mount
 * @param {{
 *   product: object,
 *   presentations?: Array,
 *   onEdit?: () => void,
 *   onBack?: () => void,
 *   onDelete?: () => Promise<void>,
 *   onPresentationAdd?: (data: { name: string, factor: number }) => Promise<void>,
 *   onPresentationEdit?: (pid: number, data: { name: string, factor: number }) => Promise<void>,
 *   onPresentationDelete?: (pid: number) => Promise<void>
 * }} opts
 */
export const renderProductDetail = (mount, opts = {}) => {
  clear(mount);
  const p = opts.product;
  const presentations = Array.isArray(opts.presentations)
    ? opts.presentations
    : [];

  // --- Header ---
  const header = h('div', { class: 'page-header' }, [
    h('h1', { class: 'page-title' }, [p.name || `Producto #${p.id}`]),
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

  // --- Card de datos del producto ---
  const estadoBadge = p.active
    ? h('span', { class: 'badge badge--success' }, ['Activo'])
    : h('span', { class: 'badge badge--neutral' }, ['Inactivo']);

  const fieldsGrid = h('div', { class: 'fiscal-block__grid' }, [
    fieldItem('SKU', p.sku),
    fieldItem('Código de barras', p.barcode || '—'),
    fieldItem('Nombre', p.name),
    fieldItem('Categoría', p.category || '—'),
    fieldItem('Unidad base', p.base_unit),
    fieldItem('Stock mínimo', formatNumber(p.stock_minimo, 2)),
    fieldItem('Punto de reorden', formatNumber(p.punto_reorden, 2)),
    fieldItem('Versión', `v${p.version ?? '?'}`),
    fieldItem('Estado', estadoBadge),
    fieldItem('Descripción', p.description || '—'),
  ]);

  const infoCard = h('div', { class: 'card' }, [
    h('div', { class: 'card__header' }, [
      h('h2', { class: 'card__title' }, ['Datos del producto']),
    ]),
    fieldsGrid,
    h(
      'p',
      { class: 'form-hint', style: { marginTop: '1rem' } },
      [
        p.created_at ? `Creado: ${formatDateTime(p.created_at)}` : null,
        p.updated_at ? ` · Actualizado: ${formatDateTime(p.updated_at)}` : null,
      ].filter(Boolean),
    ),
  ]);

  // --- Card de presentaciones ---
  const presentationsCard = renderPresentationsCard(presentations, opts);

  mount.appendChild(
    h('div', { class: 'page' }, [header, infoCard, presentationsCard]),
  );
};

/** @param {string} label @param {string|Node} value */
const fieldItem = (label, value) =>
  h('div', { class: 'fiscal-block__item' }, [
    h('span', { class: 'fiscal-block__label' }, [label]),
    typeof value === 'string'
      ? h('span', { class: 'fiscal-block__value' }, [value])
      : value,
  ]);

/**
 * Sección de presentaciones: tabla + form de agregar + acciones edit/delete.
 */
const renderPresentationsCard = (presentations, opts) => {
  // --- Tabla ---
  let body;
  if (presentations.length === 0) {
    body = h('div', { class: 'empty-state' }, [
      h('p', { class: 'empty-state__hint' }, [
        'Este producto no tiene presentaciones. Agrega al menos una (ej: "Unidad", factor 1) para poder comprarlo o venderlo.',
      ]),
    ]);
  } else {
    const rows = presentations.map((pr) =>
      h('tr', {}, [
        h('td', {}, [pr.name]),
        h('td', { class: 'num' }, [formatNumber(pr.factor, 4)]),
        h('td', {}, [
          h(
            'button',
            {
              class: 'btn btn--ghost btn--sm',
              type: 'button',
              onClick: () => openEditModal(pr, opts),
            },
            ['Editar'],
          ),
          ' ',
          h(
            'button',
            {
              class: 'btn btn--danger btn--sm',
              type: 'button',
              onClick: () => opts.onPresentationDelete?.(pr.id),
            },
            ['Eliminar'],
          ),
        ]),
      ]),
    );
    body = h('div', { class: 'table-wrapper' }, [
      h('table', { class: 'table' }, [
        h('thead', {}, [
          h('tr', {}, [
            h('th', {}, ['Nombre']),
            h('th', { class: 'num' }, ['Factor']),
            h('th', {}, ['']),
          ]),
        ]),
        h('tbody', {}, rows),
      ]),
    ]);
  }

  // --- Form de agregar ---
  const nameInput = h('input', {
    class: 'form-input',
    type: 'text',
    name: 'name',
    placeholder: 'Ej: Caja x12',
    required: true,
  });
  const factorInput = h('input', {
    class: 'form-input',
    type: 'number',
    name: 'factor',
    placeholder: 'Ej: 12',
    step: '0.0001',
    min: '0.0001',
    required: true,
  });
  const addBtn = h('button', { class: 'btn btn--primary', type: 'submit' }, [
    '+ Agregar presentación',
  ]);
  const addError = h('div', { class: 'form-error', role: 'alert' });
  addError.setAttribute('hidden', '');

  const addForm = h(
    'form',
    {
      class: 'form',
      style: { marginTop: '1rem' },
      novalidate: true,
      onSubmit: async (e) => {
        e.preventDefault();
        addError.setAttribute('hidden', '');
        const name = nameInput.value.trim();
        const factor = Number(factorInput.value);
        if (!name) {
          addError.textContent = 'Nombre requerido.';
          addError.removeAttribute('hidden');
          return;
        }
        if (!(factor > 0)) {
          addError.textContent = 'El factor debe ser mayor a 0.';
          addError.removeAttribute('hidden');
          return;
        }
        addBtn.disabled = true;
        addBtn.textContent = 'Agregando...';
        try {
          await opts.onPresentationAdd?.({ name, factor });
          // El controller re-renderiza la vista tras éxito
        } catch (err) {
          addError.textContent = humanizeError(
            err?.code,
            err?.message || 'Error al agregar.',
          );
          addError.removeAttribute('hidden');
          addBtn.disabled = false;
          addBtn.textContent = '+ Agregar presentación';
        }
      },
    },
    [
      addError,
      h('div', { class: 'form-row form-row--2' }, [
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label form-label--required' }, ['Nombre']),
          nameInput,
        ]),
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label form-label--required' }, [
            'Factor (unidades base)',
          ]),
          factorInput,
        ]),
      ]),
      addBtn,
    ],
  );

  return h('div', { class: 'card' }, [
    h('div', { class: 'card__header' }, [
      h('h2', { class: 'card__title' }, [
        `Presentaciones (${presentations.length})`,
      ]),
    ]),
    body,
    addForm,
  ]);
};

/**
 * Modal de edición de presentación.
 */
const openEditModal = (pr, opts) => {
  const nameInput = h('input', {
    class: 'form-input',
    type: 'text',
    name: 'name',
    value: pr.name || '',
  });
  const factorInput = h('input', {
    class: 'form-input',
    type: 'number',
    name: 'factor',
    step: '0.0001',
    min: '0.0001',
    value: pr.factor ?? '',
  });
  const errorBox = h('div', { class: 'form-error', role: 'alert' });
  errorBox.setAttribute('hidden', '');

  const form = h('form', { class: 'form' }, [
    errorBox,
    h('div', { class: 'form-field' }, [
      h('label', { class: 'form-label form-label--required' }, ['Nombre']),
      nameInput,
    ]),
    h('div', { class: 'form-field' }, [
      h('label', { class: 'form-label form-label--required' }, ['Factor']),
      factorInput,
    ]),
  ]);

  let modalRef;
  modalRef = openModal({
    title: 'Editar presentación',
    body: form,
    actions: [
      { label: 'Cancelar', variant: 'ghost' },
      {
        label: 'Guardar',
        variant: 'primary',
        closeOnClick: false,
        onClick: async () => {
          errorBox.setAttribute('hidden', '');
          const name = nameInput.value.trim();
          const factor = Number(factorInput.value);
          if (!name || !(factor > 0)) {
            errorBox.textContent = 'Nombre requerido y factor > 0.';
            errorBox.removeAttribute('hidden');
            return;
          }
          try {
            await opts.onPresentationEdit?.(pr.id, { name, factor });
            modalRef.close();
          } catch (err) {
            errorBox.textContent = humanizeError(
              err?.code,
              err?.message || 'Error al guardar.',
            );
            errorBox.removeAttribute('hidden');
          }
        },
      },
    ],
  });
};

export default renderProductDetail;
