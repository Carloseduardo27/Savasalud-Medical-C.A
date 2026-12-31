/**
 * @file /public/js/views/purchases/fiscalBlock.view.js
 * @description Bloque fiscal de compras — 5 campos obligatorios e inmutables.
 * Dos exportaciones:
 *   - renderFiscalBlockReadonly(fiscal): display readonly para detail
 *   - createFiscalBlockEditor(): editor para form (create)
 * Usa las clases .fiscal-block* de components.css (coherente con PDF).
 */

import { h } from '../../utils/dom.js';
import { formatDateTime } from '../../utils/format.js';

// ============================================================
// Readonly (detail view)
// ============================================================

const fieldItem = (label, value) =>
  h('div', { class: 'fiscal-block__item' }, [
    h('span', { class: 'fiscal-block__label' }, [label]),
    h('span', { class: 'fiscal-block__value' }, [String(value ?? '—')]),
  ]);

/**
 * Renderiza el bloque fiscal en modo SOLO LECTURA (para el detalle).
 * @param {{
 *   supplier_legal_name?: string,
 *   supplier_rif?: string,
 *   invoice_number?: string,
 *   control_number?: string,
 *   issue_date?: string,
 *   registered_by?: number,
 *   registered_at?: string
 * }} fiscal
 * @returns {HTMLElement}
 */
export const renderFiscalBlockReadonly = (fiscal) => {
  const f = fiscal || {};
  return h('div', { class: 'fiscal-block' }, [
    h('div', { class: 'fiscal-block__title' }, ['Datos fiscales (INMUTABLES)']),
    h('div', { class: 'fiscal-block__grid' }, [
      fieldItem('Razón social', f.supplier_legal_name),
      fieldItem('RIF', f.supplier_rif),
      fieldItem('N° Factura', f.invoice_number),
      fieldItem('N° Control', f.control_number),
      fieldItem('Fecha emisión', f.issue_date),
    ]),
    f.registered_at
      ? h('p', { class: 'form-hint', style: { marginTop: '0.75rem' } }, [
          `Registrado: ${formatDateTime(f.registered_at)}`,
        ])
      : null,
  ]);
};

// ============================================================
// Editor (form view)
// ============================================================

/**
 * Crea el bloque fiscal en modo EDICIÓN para el formulario de nueva compra.
 *
 * Devuelve un objeto con:
 *   - el: HTMLElement para montar en el form
 *   - getValues(): los 5 campos con trim/normalización
 *   - markInvalid(field): marca un campo con borde rojo (para errores del backend)
 *   - clearErrors(): limpia las marcas
 *   - focus(): enfoca el primer input
 *
 * @returns {{
 *   el: HTMLElement,
 *   getValues: () => {
 *     supplier_legal_name: string,
 *     supplier_rif: string,
 *     invoice_number: string,
 *     control_number: string,
 *     issue_date: string,
 *   },
 *   markInvalid: (field: string) => void,
 *   clearErrors: () => void,
 *   focus: () => void,
 * }}
 */
export const createFiscalBlockEditor = () => {
  const legalName = h('input', {
    class: 'form-input',
    type: 'text',
    id: 'fiscal-legal-name',
    name: 'supplier_legal_name',
    autofocus: true,
    autocomplete: 'off',
  });
  const rif = h('input', {
    class: 'form-input',
    type: 'text',
    id: 'fiscal-rif',
    name: 'supplier_rif',
    placeholder: 'Ej: J-12345678-9',
    autocomplete: 'off',
  });
  const invoice = h('input', {
    class: 'form-input',
    type: 'text',
    id: 'fiscal-invoice',
    name: 'invoice_number',
    placeholder: 'Ej: F-001',
    autocomplete: 'off',
  });
  const control = h('input', {
    class: 'form-input',
    type: 'text',
    id: 'fiscal-control',
    name: 'control_number',
    placeholder: 'Ej: 00-12345678',
    autocomplete: 'off',
  });
  const date = h('input', {
    class: 'form-input',
    type: 'date',
    id: 'fiscal-date',
    name: 'issue_date',
  });

  // Default: hoy (YYYY-MM-DD). El backend acepta ISO date.
  try {
    date.value = new Date().toISOString().slice(0, 10);
  } catch {
    // Noop
  }

  const el = h('div', { class: 'fiscal-block' }, [
    h('div', { class: 'fiscal-block__title' }, [
      'Datos fiscales (OBLIGATORIOS — INMUTABLES tras guardar)',
    ]),
    h('div', { class: 'form-row form-row--2' }, [
      h('div', { class: 'form-field' }, [
        h(
          'label',
          {
            class: 'form-label form-label--required',
            for: 'fiscal-legal-name',
          },
          ['Razón social del proveedor'],
        ),
        legalName,
      ]),
      h('div', { class: 'form-field' }, [
        h(
          'label',
          { class: 'form-label form-label--required', for: 'fiscal-rif' },
          ['RIF'],
        ),
        rif,
        h('p', { class: 'form-hint' }, [
          'Formato: J-12345678-9 (J/V/G/E/P + 8 dígitos + 1 dígito)',
        ]),
      ]),
    ]),
    h('div', { class: 'form-row form-row--2' }, [
      h('div', { class: 'form-field' }, [
        h(
          'label',
          { class: 'form-label form-label--required', for: 'fiscal-invoice' },
          ['N° Factura'],
        ),
        invoice,
      ]),
      h('div', { class: 'form-field' }, [
        h(
          'label',
          { class: 'form-label form-label--required', for: 'fiscal-control' },
          ['N° Control'],
        ),
        control,
        h('p', { class: 'form-hint' }, ['Formato SENIAT: 00-12345678']),
      ]),
    ]),
    h('div', { class: 'form-field' }, [
      h(
        'label',
        { class: 'form-label form-label--required', for: 'fiscal-date' },
        ['Fecha de emisión'],
      ),
      date,
    ]),
  ]);

  const inputMap = {
    supplier_legal_name: legalName,
    supplier_rif: rif,
    invoice_number: invoice,
    control_number: control,
    issue_date: date,
  };

  return {
    el,
    getValues: () => ({
      supplier_legal_name: legalName.value.trim(),
      supplier_rif: rif.value.trim().toUpperCase(),
      invoice_number: invoice.value.trim(),
      control_number: control.value.trim(),
      issue_date: date.value,
    }),
    markInvalid: (field) => {
      const input = inputMap[field];
      if (input) input.setAttribute('aria-invalid', 'true');
    },
    clearErrors: () => {
      for (const input of Object.values(inputMap)) {
        input.removeAttribute('aria-invalid');
      }
    },
    focus: () => legalName.focus(),
  };
};

export default { renderFiscalBlockReadonly, createFiscalBlockEditor };
