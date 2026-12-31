/**
 * @file /public/js/views/catalog/supplierForm.view.js
 * @description Vista de formulario de proveedor — sirve para NEW y EDIT.
 * RIF obligatorio con regex venezolana. Validación en vivo.
 */

import { h, clear } from '../../utils/dom.js';
import { humanizeError, isValidRif } from '../../utils/validators.js';

/**
 * @param {HTMLElement} mount
 * @param {{
 *   supplier?: object,
 *   onSubmit?: (data: object) => Promise<void>,
 *   onCancel?: () => void
 * }} [opts]
 */
export const renderSupplierForm = (mount, opts = {}) => {
  clear(mount);
  const s = opts.supplier || null;
  const isEdit = Boolean(s && s.id);

  const title = isEdit
    ? `Editar proveedor · ${s.legal_name}`
    : 'Nuevo proveedor';

  const legalNameInput = h('input', {
    class: 'form-input',
    type: 'text',
    id: 'sf-legal-name',
    name: 'legal_name',
    value: s?.legal_name || '',
    required: true,
    autofocus: true,
  });
  const rifInput = h('input', {
    class: 'form-input',
    type: 'text',
    id: 'sf-rif',
    name: 'rif',
    value: s?.rif || '',
    placeholder: 'Ej: J-12345678-9',
    required: true,
  });
  const emailInput = h('input', {
    class: 'form-input',
    type: 'email',
    id: 'sf-email',
    name: 'email',
    value: s?.email || '',
  });
  const phoneInput = h('input', {
    class: 'form-input',
    type: 'text',
    id: 'sf-phone',
    name: 'phone',
    value: s?.phone || '',
  });
  const contactInput = h('input', {
    class: 'form-input',
    type: 'text',
    id: 'sf-contact',
    name: 'contact_name',
    value: s?.contact_name || '',
  });
  const addressInput = h(
    'textarea',
    {
      class: 'form-textarea',
      id: 'sf-address',
      name: 'address',
      rows: '3',
    },
    [s?.address || ''],
  );

  const errorBox = h('div', { class: 'form-error', role: 'alert' });
  errorBox.setAttribute('hidden', '');
  const submitBtn = h('button', { class: 'btn btn--primary', type: 'submit' }, [
    isEdit ? 'Guardar cambios' : 'Crear proveedor',
  ]);
  const cancelBtn = h(
    'button',
    {
      class: 'btn btn--ghost',
      type: 'button',
      onClick: () => opts.onCancel?.(),
    },
    ['Cancelar'],
  );

  const setError = (msg) => {
    if (msg) {
      errorBox.textContent = msg;
      errorBox.removeAttribute('hidden');
    } else {
      errorBox.textContent = '';
      errorBox.setAttribute('hidden', '');
    }
  };
  const clearInvalid = () => {
    for (const el of [
      legalNameInput,
      rifInput,
      emailInput,
      phoneInput,
      contactInput,
    ]) {
      el.removeAttribute('aria-invalid');
    }
  };
  const markInvalid = (field) => {
    const map = {
      legal_name: legalNameInput,
      rif: rifInput,
      email: emailInput,
      phone: phoneInput,
      contact_name: contactInput,
    };
    if (map[field]) map[field].setAttribute('aria-invalid', 'true');
  };

  const form = h(
    'form',
    {
      class: 'form',
      novalidate: true,
      onSubmit: async (e) => {
        e.preventDefault();
        setError('');
        clearInvalid();

        const legal_name = legalNameInput.value.trim();
        const rif = rifInput.value.trim().toUpperCase();

        if (!legal_name) {
          markInvalid('legal_name');
          setError('Razón social requerida.');
          return;
        }
        if (!rif) {
          markInvalid('rif');
          setError('RIF requerido.');
          return;
        }
        if (!isValidRif(rif)) {
          markInvalid('rif');
          setError(
            'RIF inválido. Formato: J-12345678-9 (letra J/V/G/E/P, 8 dígitos, 1 dígito).',
          );
          return;
        }

        const data = {
          legal_name,
          rif,
          email: emailInput.value.trim() || null,
          phone: phoneInput.value.trim() || null,
          contact_name: contactInput.value.trim() || null,
          address: addressInput.value.trim() || null,
        };

        submitBtn.disabled = true;
        submitBtn.textContent = isEdit ? 'Guardando...' : 'Creando...';
        try {
          await opts.onSubmit?.(data);
        } catch (err) {
          if (Array.isArray(err?.fields)) {
            for (const f of err.fields) if (f.field) markInvalid(f.field);
          }
          if (err?.code === 'DUPLICATE_RIF') markInvalid('rif');
          setError(
            humanizeError(err?.code, err?.message || 'Error al guardar.'),
          );
          submitBtn.disabled = false;
          submitBtn.textContent = isEdit
            ? 'Guardar cambios'
            : 'Crear proveedor';
        }
      },
    },
    [
      errorBox,
      h('div', { class: 'form-field' }, [
        h(
          'label',
          { class: 'form-label form-label--required', for: 'sf-legal-name' },
          ['Razón social'],
        ),
        legalNameInput,
      ]),
      h('div', { class: 'form-row form-row--2' }, [
        h('div', { class: 'form-field' }, [
          h(
            'label',
            { class: 'form-label form-label--required', for: 'sf-rif' },
            ['RIF'],
          ),
          rifInput,
          h('p', { class: 'form-hint' }, [
            'Formato: J-12345678-9 (J/V/G/E/P + 8 dígitos + 1 dígito)',
          ]),
        ]),
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label', for: 'sf-contact' }, [
            'Persona de contacto',
          ]),
          contactInput,
        ]),
      ]),
      h('div', { class: 'form-row form-row--2' }, [
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label', for: 'sf-email' }, ['Email']),
          emailInput,
        ]),
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label', for: 'sf-phone' }, ['Teléfono']),
          phoneInput,
        ]),
      ]),
      h('div', { class: 'form-field' }, [
        h('label', { class: 'form-label', for: 'sf-address' }, ['Dirección']),
        addressInput,
      ]),
      h('div', { class: 'page-actions' }, [submitBtn, cancelBtn]),
    ],
  );

  mount.appendChild(
    h('div', { class: 'page' }, [
      h('div', { class: 'page-header' }, [
        h('h1', { class: 'page-title' }, [title]),
      ]),
      h('div', { class: 'card' }, [form]),
    ]),
  );
};

export default renderSupplierForm;
