/**
 * @file /public/js/views/catalog/productForm.view.js
 * @description Vista de formulario de producto — sirve para NEW y EDIT.
 * Detecta modo por la presencia de `opts.product`.
 */

import { h, clear } from '../../utils/dom.js';
import { humanizeError } from '../../utils/validators.js';

/**
 * @param {HTMLElement} mount
 * @param {{
 *   product?: object,
 *   onSubmit?: (data: object) => Promise<void>,
 *   onCancel?: () => void
 * }} [opts]
 */
export const renderProductForm = (mount, opts = {}) => {
  clear(mount);
  const p = opts.product || null;
  const isEdit = Boolean(p && p.id);

  const title = isEdit ? `Editar producto · ${p.name}` : 'Nuevo producto';

  // --- Campos ---
  const skuInput = h('input', {
    class: 'form-input',
    type: 'text',
    id: 'pf-sku',
    name: 'sku',
    value: p?.sku || '',
    required: true,
    autofocus: true,
  });
  const nameInput = h('input', {
    class: 'form-input',
    type: 'text',
    id: 'pf-name',
    name: 'name',
    value: p?.name || '',
    required: true,
  });
  const baseUnitInput = h('input', {
    class: 'form-input',
    type: 'text',
    id: 'pf-base-unit',
    name: 'base_unit',
    value: p?.base_unit || '',
    placeholder: 'Ej: UND, KG, LT',
    required: true,
  });
  const barcodeInput = h('input', {
    class: 'form-input',
    type: 'text',
    id: 'pf-barcode',
    name: 'barcode',
    value: p?.barcode || '',
  });
  const categoryInput = h('input', {
    class: 'form-input',
    type: 'text',
    id: 'pf-category',
    name: 'category',
    value: p?.category || '',
  });
  const stockMinInput = h('input', {
    class: 'form-input',
    type: 'number',
    id: 'pf-stock-minimo',
    name: 'stock_minimo',
    step: '0.0001',
    min: '0',
    value: p?.stock_minimo ?? 0,
  });
  const reorderInput = h('input', {
    class: 'form-input',
    type: 'number',
    id: 'pf-punto-reorden',
    name: 'punto_reorden',
    step: '0.0001',
    min: '0',
    value: p?.punto_reorden ?? 0,
  });
  const descInput = h(
    'textarea',
    {
      class: 'form-textarea',
      id: 'pf-description',
      name: 'description',
      rows: '3',
    },
    [p?.description || ''],
  );

  const errorBox = h('div', { class: 'form-error', role: 'alert' });
  errorBox.setAttribute('hidden', '');

  const submitBtn = h('button', { class: 'btn btn--primary', type: 'submit' }, [
    isEdit ? 'Guardar cambios' : 'Crear producto',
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
      skuInput,
      nameInput,
      baseUnitInput,
      barcodeInput,
      categoryInput,
      stockMinInput,
      reorderInput,
    ]) {
      el.removeAttribute('aria-invalid');
    }
  };

  const markInvalid = (fieldName) => {
    const map = {
      sku: skuInput,
      name: nameInput,
      base_unit: baseUnitInput,
      barcode: barcodeInput,
      category: categoryInput,
      stock_minimo: stockMinInput,
      punto_reorden: reorderInput,
    };
    const el = map[fieldName];
    if (el) el.setAttribute('aria-invalid', 'true');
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

        const sku = skuInput.value.trim();
        const name = nameInput.value.trim();
        const base_unit = baseUnitInput.value.trim();
        if (!sku || !name || !base_unit) {
          if (!sku) markInvalid('sku');
          if (!name) markInvalid('name');
          if (!base_unit) markInvalid('base_unit');
          setError('SKU, Nombre y Unidad base son obligatorios.');
          return;
        }

        const stock_minimo = Number(stockMinInput.value || 0);
        const punto_reorden = Number(reorderInput.value || 0);
        if (Number.isNaN(stock_minimo) || stock_minimo < 0) {
          markInvalid('stock_minimo');
          setError('Stock mínimo debe ser un número ≥ 0.');
          return;
        }
        if (Number.isNaN(punto_reorden) || punto_reorden < 0) {
          markInvalid('punto_reorden');
          setError('Punto de reorden debe ser un número ≥ 0.');
          return;
        }

        const data = {
          sku,
          name,
          base_unit,
          barcode: barcodeInput.value.trim() || null,
          category: categoryInput.value.trim() || null,
          stock_minimo,
          punto_reorden,
          description: descInput.value.trim() || null,
        };

        submitBtn.disabled = true;
        submitBtn.textContent = isEdit ? 'Guardando...' : 'Creando...';
        try {
          await opts.onSubmit?.(data);
          // Éxito: controller navega
        } catch (err) {
          // Mapear fields del backend
          if (Array.isArray(err?.fields)) {
            for (const f of err.fields) {
              if (f.field) markInvalid(f.field);
            }
          }
          // Códigos especiales
          if (err?.code === 'DUPLICATE_SKU') markInvalid('sku');
          if (err?.code === 'DUPLICATE_BARCODE') markInvalid('barcode');

          setError(
            humanizeError(err?.code, err?.message || 'Error al guardar.'),
          );
          submitBtn.disabled = false;
          submitBtn.textContent = isEdit ? 'Guardar cambios' : 'Crear producto';
        }
      },
    },
    [
      errorBox,
      h('div', { class: 'form-row form-row--2' }, [
        h('div', { class: 'form-field' }, [
          h(
            'label',
            { class: 'form-label form-label--required', for: 'pf-sku' },
            ['SKU'],
          ),
          skuInput,
        ]),
        h('div', { class: 'form-field' }, [
          h(
            'label',
            { class: 'form-label form-label--required', for: 'pf-name' },
            ['Nombre'],
          ),
          nameInput,
        ]),
      ]),
      h('div', { class: 'form-row form-row--2' }, [
        h('div', { class: 'form-field' }, [
          h(
            'label',
            { class: 'form-label form-label--required', for: 'pf-base-unit' },
            ['Unidad base'],
          ),
          baseUnitInput,
          h('p', { class: 'form-hint' }, ['Ej: UND, KG, LT, MT']),
        ]),
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label', for: 'pf-category' }, [
            'Categoría (opcional)',
          ]),
          categoryInput,
        ]),
      ]),
      h('div', { class: 'form-row form-row--2' }, [
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label', for: 'pf-barcode' }, [
            'Código de barras (opcional)',
          ]),
          barcodeInput,
        ]),
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label', for: 'pf-stock-minimo' }, [
            'Stock mínimo',
          ]),
          stockMinInput,
        ]),
      ]),
      h('div', { class: 'form-row form-row--2' }, [
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label', for: 'pf-punto-reorden' }, [
            'Punto de reorden',
          ]),
          reorderInput,
          h('p', { class: 'form-hint' }, [
            'Se avisará cuando el stock caiga bajo este nivel.',
          ]),
        ]),
        h('div', { class: 'form-field' }, [
          // spacer para mantener grid
        ]),
      ]),
      h('div', { class: 'form-field' }, [
        h('label', { class: 'form-label', for: 'pf-description' }, [
          'Descripción (opcional)',
        ]),
        descInput,
      ]),
      h('div', { class: 'page-actions' }, [submitBtn, cancelBtn]),
    ],
  );

  const wrapper = h('div', { class: 'page' }, [
    h('div', { class: 'page-header' }, [
      h('h1', { class: 'page-title' }, [title]),
    ]),
    h('div', { class: 'card' }, [form]),
  ]);

  mount.appendChild(wrapper);
};

export default renderProductForm;
