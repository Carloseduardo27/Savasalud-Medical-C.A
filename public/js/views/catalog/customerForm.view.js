/**
 * @file /public/js/views/catalog/customerForm.view.js
 * @description Vista de formulario de cliente — sirve para NEW y EDIT.
 * RIF es OPCIONAL (null permitido). Solo se valida si está presente.
 * En EDIT, si RIF está vacío se envía `null` para limpiarlo en BD.
 */

import { h, clear } from '../../utils/dom.js';
import { humanizeError, isValidRif } from '../../utils/validators.js';

/**
 * @param {HTMLElement} mount
 * @param {{
 *   customer?: object,
 *   onSubmit?: (data: object) => Promise<void>,
 *   onCancel?: () => void
 * }} [opts]
 */
export const renderCustomerForm = (mount, opts = {}) => {
  clear(mount);
  const c = opts.customer || null;
  const isEdit = Boolean(c && c.id);

  const title = isEdit ? `Editar cliente · ${c.name}` : 'Nuevo cliente';

  const nameInput = h('input', {
    class: 'form-input',
    type: 'text',
    id: 'cf-name',
    name: 'name',
    value: c?.name || '',
    required: true,
    autofocus: true,
  });
  const rifInput = h('input', {
    class: 'form-input',
    type: 'text',
    id: 'cf-rif',
    name: 'rif',
    value: c?.rif || '',
    placeholder: 'Opcional — Ej: V-12345678-9',
  });
  const emailInput = h('input', {
    class: 'form-input',
    type: 'email',
    id: 'cf-email',
    name: 'email',
    value: c?.email || '',
  });
  const phoneInput = h('input', {
    class: 'form-input',
    type: 'text',
    id: 'cf-phone',
    name: 'phone',
    value: c?.phone || '',
  });
  const addressInput = h(
    'textarea',
    {
      class: 'form-textarea',
      id: 'cf-address',
      name: 'address',
      rows: '3',
    },
    [c?.address || ''],
  );

  const errorBox = h('div', { class: 'form-error', role: 'alert' });
  errorBox.setAttribute('hidden', '');
  const submitBtn = h('button', { class: 'btn btn--primary', type: 'submit' }, [
    isEdit ? 'Guardar cambios' : 'Crear cliente',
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
    for (const el of [nameInput, rifInput, emailInput, phoneInput]) {
      el.removeAttribute('aria-invalid');
    }
  };
  const markInvalid = (field) => {
    const map = {
      name: nameInput,
      rif: rifInput,
      email: emailInput,
      phone: phoneInput,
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

        const name = nameInput.value.trim();
        const rifRaw = rifInput.value.trim().toUpperCase();

        if (!name) {
          markInvalid('name');
          setError('Nombre requerido.');
          return;
        }

        // RIF opcional — si está presente, debe ser válido
        if (rifRaw && !isValidRif(rifRaw)) {
          markInvalid('rif');
          setError('RIF inválido. Formato: J-12345678-9 (o déjalo vacío).');
          return;
        }

        const data = {
          name,
          rif: rifRaw || null, // null explícito para "limpiar RIF" en edit
          email: emailInput.value.trim() || null,
          phone: phoneInput.value.trim() || null,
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
          setError(
            humanizeError(err?.code, err?.message || 'Error al guardar.'),
          );
          submitBtn.disabled = false;
          submitBtn.textContent = isEdit ? 'Guardar cambios' : 'Crear cliente';
        }
      },
    },
    [
      errorBox,
      h('div', { class: 'form-field' }, [
        h(
          'label',
          { class: 'form-label form-label--required', for: 'cf-name' },
          ['Nombre'],
        ),
        nameInput,
      ]),
      h('div', { class: 'form-row form-row--2' }, [
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label', for: 'cf-rif' }, [
            'RIF (opcional)',
          ]),
          rifInput,
          h('p', { class: 'form-hint' }, [
            'Si lo dejas vacío, el cliente se guarda sin RIF.',
          ]),
        ]),
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label', for: 'cf-phone' }, ['Teléfono']),
          phoneInput,
        ]),
      ]),
      h('div', { class: 'form-field' }, [
        h('label', { class: 'form-label', for: 'cf-email' }, ['Email']),
        emailInput,
      ]),
      h('div', { class: 'form-field' }, [
        h('label', { class: 'form-label', for: 'cf-address' }, ['Dirección']),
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

export default renderCustomerForm;
