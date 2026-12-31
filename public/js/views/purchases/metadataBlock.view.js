/**
 * @file /public/js/views/purchases/metadataBlock.view.js
 * @description Bloque de metadatos (clave-valor opcionales) de compras.
 * Dos exportaciones:
 *   - renderMetadataBlockReadonly(metadata): display para detail
 *   - createMetadataBlockEditor(): editor dinámico para form
 * Usa las clases .metadata-block* de components.css (coherente con PDF).
 */

import { h } from '../../utils/dom.js';
import { normalizeMetaKey } from '../../utils/validators.js';
import { formatDateTime } from '../../utils/format.js';

// ============================================================
// Readonly (detail view)
// ============================================================

const rowItem = (m) =>
  h('div', { class: 'metadata-block__row' }, [
    h('span', { class: 'metadata-block__key' }, [m.key]),
    h('span', { class: 'metadata-block__value' }, [String(m.value ?? '—')]),
  ]);

/**
 * Renderiza el bloque de metadatos en modo SOLO LECTURA.
 * @param {Array<{ key: string, value: string, created_by?: number, created_at?: string }>} metadata
 * @returns {HTMLElement}
 */
export const renderMetadataBlockReadonly = (metadata) => {
  const list = Array.isArray(metadata) ? metadata : [];
  return h('div', { class: 'metadata-block' }, [
    h('div', { class: 'metadata-block__title' }, [
      `Datos adicionales (${list.length})`,
    ]),
    list.length === 0
      ? h('p', { class: 'form-hint' }, ['Sin datos adicionales.'])
      : h('div', {}, list.map(rowItem)),
  ]);
};

// ============================================================
// Editor (form view)
// ============================================================

/**
 * Crea el bloque de metadatos en modo EDICIÓN.
 * Empieza con 1 fila vacía (el usuario rellena o la deja vacía — se ignora).
 *
 * Devuelve:
 *   - el: HTMLElement para montar
 *   - getValues(): array de { key, value } (filas vacías filtradas)
 *   - markInvalid(field): marca un campo (soporta `metadata[N].key|value`)
 *   - clearErrors()
 *   - validate(): chequeo de duplicados por clave normalizada
 *
 * @returns {{
 *   el: HTMLElement,
 *   getValues: () => Array<{ key: string, value: string }>,
 *   markInvalid: (field: string) => void,
 *   clearErrors: () => void,
 *   validate: () => { valid: boolean, errors: Array<{ field: string, message: string }> },
 * }}
 */
export const createMetadataBlockEditor = () => {
  const rowsContainer = h('div', {
    style: { display: 'flex', flexDirection: 'column', gap: '0.75rem' },
  });

  const rowStates = []; // { id, keyInput, valueInput, keyPreview, rowEl }
  let nextId = 1;

  const updateKeyPreview = (state) => {
    const normalized = normalizeMetaKey(state.keyInput.value);
    state.keyPreview.textContent = normalized
      ? `→ ${normalized}`
      : '(se normalizará al guardar: lowercase, sin espacios, sin tildes)';
  };

  const addRow = (initial = { key: '', value: '' }) => {
    const id = nextId++;

    const keyInput = h('input', {
      class: 'form-input',
      type: 'text',
      placeholder: 'Nombre del campo (ej: orden_compra)',
      value: initial.key || '',
      autocomplete: 'off',
    });
    const valueInput = h('input', {
      class: 'form-input',
      type: 'text',
      placeholder: 'Valor',
      value: initial.value || '',
      autocomplete: 'off',
    });
    const keyPreview = h('span', {
      class: 'form-hint',
      style: { fontSize: '0.7rem', fontFamily: 'var(--font-mono)' },
    });

    const rowEl = h('div', { class: 'form-row form-row--2' }, [
      h('div', { class: 'form-field' }, [keyInput, keyPreview]),
      h('div', { class: 'form-field' }, [valueInput]),
      h(
        'button',
        {
          class: 'btn btn--ghost btn--sm',
          type: 'button',
          'aria-label': 'Eliminar campo',
          style: { alignSelf: 'flex-end' },
          onClick: () => {
            const idx = rowStates.findIndex((r) => r.id === id);
            if (idx >= 0) rowStates.splice(idx, 1);
            rowEl.remove();
          },
        },
        ['×'],
      ),
    ]);

    const state = { id, keyInput, valueInput, keyPreview, rowEl };
    rowStates.push(state);

    keyInput.addEventListener('input', () => updateKeyPreview(state));
    updateKeyPreview(state);

    rowsContainer.appendChild(rowEl);
  };

  const el = h('div', { class: 'metadata-block' }, [
    h('div', { class: 'metadata-block__title' }, [
      'Datos adicionales (opcionales)',
    ]),
    h('p', { class: 'form-hint', style: { marginBottom: '0.75rem' } }, [
      'Puedes agregar campos clave-valor que no están en el bloque fiscal. ' +
        'Las claves se normalizan automáticamente: minúsculas, espacios → _ , sin tildes.',
    ]),
    rowsContainer,
    h(
      'button',
      {
        class: 'btn btn--ghost btn--sm',
        type: 'button',
        style: { marginTop: '0.75rem' },
        onClick: () => addRow(),
      },
      ['+ Añadir campo'],
    ),
  ]);

  // Empezar con 1 fila vacía para que el patrón sea visible.
  addRow();

  const getValues = () =>
    rowStates
      .map((s) => ({
        key: s.keyInput.value.trim(),
        value: s.valueInput.value.trim(),
      }))
      .filter((r) => r.key && r.value);

  return {
    el,
    getValues,
    markInvalid: (field) => {
      const m = String(field || '').match(/^metadata\[(\d+)\]\.(key|value)$/);
      if (!m) return;
      const idx = Number(m[1]);
      const state = rowStates[idx];
      if (!state) return;
      if (m[2] === 'key') state.keyInput.setAttribute('aria-invalid', 'true');
      if (m[2] === 'value')
        state.valueInput.setAttribute('aria-invalid', 'true');
    },
    clearErrors: () => {
      for (const s of rowStates) {
        s.keyInput.removeAttribute('aria-invalid');
        s.valueInput.removeAttribute('aria-invalid');
      }
    },
    validate: () => {
      // Duplicados por clave normalizada — filtra solo filas con datos
      const entries = getValues();
      const seen = new Set();
      const errors = [];
      entries.forEach((e, i) => {
        const nk = normalizeMetaKey(e.key);
        if (!nk) {
          errors.push({
            field: `metadata[${i}].key`,
            message: 'Clave inválida tras normalizar.',
          });
          return;
        }
        if (seen.has(nk)) {
          errors.push({
            field: `metadata[${i}].key`,
            message: 'Clave duplicada (tras normalizar).',
          });
        } else {
          seen.add(nk);
        }
      });
      return { valid: errors.length === 0, errors };
    },
  };
};

export default { renderMetadataBlockReadonly, createMetadataBlockEditor };
