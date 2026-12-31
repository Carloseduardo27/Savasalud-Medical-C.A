/**
 * @file /public/js/views/purchases/purchaseForm.view.js
 * @description Vista del formulario de nueva compra. Bloque fiscal (5 campos),
 * items dinámicos, metadata dinámica, freight + currency, y cálculo en vivo
 * con la misma fórmula que el backend (Opción B).
 *
 * Compras son inmutables — este form solo hace POST. No hay edit.
 */

import { h, clear } from '../../utils/dom.js';
import { formatCurrency, formatNumber } from '../../utils/format.js';
import {
  humanizeError,
  isValidRif,
  isValidControlNumber,
  isValidIsoDate,
} from '../../utils/validators.js';
import { calculateCosts, toQtyBase } from '../../utils/purchaseCalculator.js';
import { createFiscalBlockEditor } from './fiscalBlock.view.js';
import { createMetadataBlockEditor } from './metadataBlock.view.js';

/**
 * @param {HTMLElement} mount
 * @param {{
 *   products?: Array<{ id:number, sku:string, name:string, base_unit:string }>,
 *   onLoadPresentations?: (productId: number|string) => Promise<Array<{ id:number, name:string, factor:number }>>,
 *   onSubmit?: (data: object) => Promise<void>,
 *   onCancel?: () => void,
 * }} [opts]
 */
export const renderPurchaseForm = (mount, opts = {}) => {
  clear(mount);
  const products = Array.isArray(opts.products) ? opts.products : [];

  // --- Bloques reutilizables ---
  const fiscal = createFiscalBlockEditor();
  const metadata = createMetadataBlockEditor();

  // --- Error box global ---
  const errorBox = h('div', { class: 'form-error', role: 'alert' });
  errorBox.setAttribute('hidden', '');

  const setError = (msg) => {
    if (msg) {
      errorBox.textContent = msg;
      errorBox.removeAttribute('hidden');
    } else {
      errorBox.textContent = '';
      errorBox.setAttribute('hidden', '');
    }
  };

  // --- Opcionales ---
  const freightInput = h('input', {
    class: 'form-input',
    type: 'number',
    id: 'pf-freight',
    step: '0.0001',
    min: '0',
    placeholder: '0',
  });
  const currencyInput = h('input', {
    class: 'form-input',
    type: 'text',
    id: 'pf-currency',
    value: 'VES',
    maxlength: '3',
    placeholder: 'VES',
    style: { textTransform: 'uppercase' },
  });
  const exchangeInput = h('input', {
    class: 'form-input',
    type: 'number',
    id: 'pf-exchange',
    step: '0.0001',
    min: '0',
    placeholder: 'Opcional',
  });

  // --- Items state ---
  /** @type {Array<{ id:number, productId:string, presentationName:string, factor:number, qtyInput:HTMLInputElement, unitCostInput:HTMLInputElement, ivaInput:HTMLInputElement, previewEl:HTMLElement, rowEl:HTMLElement, presentations:Array, presentationSelect:HTMLSelectElement, reqId:number }>} */
  const rowStates = [];
  let nextRowId = 1;
  let anyItemChanged = false;

  const itemsContainer = h('div', {
    style: { display: 'flex', flexDirection: 'column', gap: '1rem' },
  });
  const itemsCountEl = h('span', { class: 'form-hint' });

  // --- Totales ---
  const totalsContainer = h('div', {
    class: 'card',
    style: { marginTop: '1rem' },
  });

  // ============================================================
  // Cálculo en vivo
  // ============================================================

  const recalc = () => {
    anyItemChanged = true;

    const freightValue = Number(freightInput.value) || 0;

    // Extraer items válidos (con product, presentation, qty > 0, cost >= 0)
    const calcs = [];
    const validRows = [];
    for (const s of rowStates) {
      const qtyPres = Number(s.qtyInput.value);
      const unitCost = Number(s.unitCostInput.value);
      const iva = Number(s.ivaInput.value) || 0;
      if (
        s.productId &&
        s.presentationName &&
        qtyPres > 0 &&
        !Number.isNaN(unitCost) &&
        unitCost >= 0 &&
        s.factor > 0
      ) {
        const qtyBase = toQtyBase(qtyPres, s.factor);
        calcs.push({ qty_base: qtyBase, unit_cost: unitCost, iva_rate: iva });
        validRows.push({ state: s, qtyBase, unitCost, iva });
      } else {
        // Preview vacío
        s.previewEl.textContent = '';
      }
    }

    let result;
    try {
      result = calculateCosts(calcs, freightValue);
    } catch {
      result = {
        items: [],
        totals: { subtotal_base: 0, iva_total: 0, freight_cost: 0, total: 0 },
      };
    }

    // Actualizar preview por item (con freight_share)
    for (let i = 0; i < validRows.length; i++) {
      const { state, qtyBase } = validRows[i];
      const calc = result.items[i];
      if (calc) {
        state.previewEl.textContent =
          `${formatNumber(qtyBase, 4)} ${state.baseUnit || ''}` +
          ` × ${formatCurrency(calc.unit_cost)}` +
          ` = ${formatCurrency(calc.subtotal_base)}` +
          (calc.iva_amount > 0
            ? ` + IVA ${formatCurrency(calc.iva_amount)}`
            : '') +
          (calc.freight_share > 0
            ? ` + flete ${formatCurrency(calc.freight_share)}`
            : '');
      }
    }

    // Render totales
    renderTotals(result.totals, result.items.length);
  };

  const renderTotals = (totals, validCount) => {
    clear(totalsContainer);
    const t = totals;
    totalsContainer.appendChild(
      h('div', { class: 'card__header' }, [
        h('h2', { class: 'card__title' }, ['Totales']),
        h('span', { class: 'form-hint' }, [
          validCount === 1 ? '1 ítem' : `${validCount} ítems`,
        ]),
      ]),
    );

    const row = (label, value) =>
      h(
        'div',
        {
          style: {
            display: 'flex',
            justifyContent: 'space-between',
            padding: '0.25rem 0',
            fontSize: '0.875rem',
          },
        },
        [
          h('span', {}, [label]),
          h('span', { style: { fontFamily: 'var(--font-mono)' } }, [value]),
        ],
      );

    totalsContainer.appendChild(
      h('div', { style: { marginTop: '0.5rem' } }, [
        row('Subtotal base', formatCurrency(t.subtotal_base)),
        row('IVA total', formatCurrency(t.iva_total)),
        row('Flete', formatCurrency(t.freight_cost)),
        h(
          'div',
          {
            style: {
              display: 'flex',
              justifyContent: 'space-between',
              padding: '0.5rem 0',
              borderTop: '1px solid var(--color-border)',
              marginTop: '0.25rem',
              fontWeight: '700',
              fontSize: '1rem',
            },
          },
          [
            h('span', {}, ['TOTAL']),
            h('span', { style: { fontFamily: 'var(--font-mono)' } }, [
              formatCurrency(t.total),
            ]),
          ],
        ),
      ]),
    );
  };

  // ============================================================
  // Fila de item
  // ============================================================

  const addItemRow = () => {
    const rowId = nextRowId++;

    const productSelect = h('select', { class: 'form-select' }, [
      h('option', { value: '' }, ['— Selecciona producto —']),
      ...products.map((p) =>
        h('option', { value: String(p.id) }, [`${p.sku} — ${p.name}`]),
      ),
    ]);

    const presentationSelect = h(
      'select',
      { class: 'form-select', disabled: true },
      [h('option', { value: '' }, ['Elige producto primero'])],
    );

    const qtyInput = h('input', {
      class: 'form-input',
      type: 'number',
      step: '0.0001',
      min: '0.0001',
      placeholder: 'Cantidad',
    });
    const unitCostInput = h('input', {
      class: 'form-input',
      type: 'number',
      step: '0.0001',
      min: '0',
      placeholder: 'Costo por unidad base',
    });
    const ivaInput = h('input', {
      class: 'form-input',
      type: 'number',
      step: '0.01',
      min: '0',
      max: '100',
      value: '16',
      placeholder: '16',
    });

    const previewEl = h('p', {
      class: 'form-hint',
      style: { fontFamily: 'var(--font-mono)', fontSize: '0.75rem' },
    });

    const removeBtn = h(
      'button',
      {
        class: 'btn btn--ghost btn--sm',
        type: 'button',
        'aria-label': 'Quitar ítem',
        onClick: () => {
          const idx = rowStates.findIndex((r) => r.id === rowId);
          if (idx >= 0) rowStates.splice(idx, 1);
          rowEl.remove();
          updateItemsCount();
          recalc();
        },
      },
      ['×'],
    );

    const rowEl = h('div', { class: 'card', style: { padding: '0.75rem' } }, [
      h('div', { class: 'form-row form-row--2' }, [
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label form-label--required' }, [
            'Producto',
          ]),
          productSelect,
        ]),
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label form-label--required' }, [
            'Presentación',
          ]),
          presentationSelect,
        ]),
      ]),
      h(
        'div',
        {
          class: 'form-row',
          style: { gridTemplateColumns: '1fr 1fr 1fr auto' },
        },
        [
          h('div', { class: 'form-field' }, [
            h('label', { class: 'form-label form-label--required' }, [
              'Cantidad',
            ]),
            qtyInput,
          ]),
          h('div', { class: 'form-field' }, [
            h('label', { class: 'form-label form-label--required' }, [
              'Costo unitario ($)',
            ]),
            unitCostInput,
            h('p', { class: 'form-hint' }, [
              'Por unidad base, no por presentación',
            ]),
          ]),
          h('div', { class: 'form-field' }, [
            h('label', { class: 'form-label' }, ['IVA %']),
            ivaInput,
          ]),
          h('div', { style: { alignSelf: 'flex-end' } }, [removeBtn]),
        ],
      ),
      previewEl,
    ]);

    const state = {
      id: rowId,
      productId: '',
      presentationName: '',
      factor: 0,
      baseUnit: '',
      qtyInput,
      unitCostInput,
      ivaInput,
      previewEl,
      rowEl,
      presentations: [],
      presentationSelect,
      reqId: 0,
    };
    rowStates.push(state);

    // Event: product change → load presentations
    productSelect.addEventListener('change', async () => {
      const pid = productSelect.value;
      state.productId = pid;
      state.presentationName = '';
      state.factor = 0;
      state.presentations = [];

      // Reset
      presentationSelect.innerHTML = '';
      presentationSelect.appendChild(
        h('option', { value: '' }, [
          pid ? 'Cargando...' : 'Elige producto primero',
        ]),
      );
      presentationSelect.disabled = !pid;

      if (!pid) {
        recalc();
        return;
      }

      const product = products.find((p) => String(p.id) === pid);
      state.baseUnit = product?.base_unit || '';

      // Race condition guard: nuevo requestId
      const thisReqId = ++state.reqId;
      try {
        const pres = await opts.onLoadPresentations?.(pid);
        if (state.reqId !== thisReqId) return; // otra petición llegó, ignorar
        state.presentations = Array.isArray(pres) ? pres : [];

        presentationSelect.innerHTML = '';
        if (state.presentations.length === 0) {
          presentationSelect.appendChild(
            h('option', { value: '' }, [
              '⚠️ Este producto no tiene presentaciones',
            ]),
          );
          presentationSelect.disabled = true;
        } else {
          presentationSelect.appendChild(
            h('option', { value: '' }, ['— Selecciona presentación —']),
          );
          for (const pr of state.presentations) {
            presentationSelect.appendChild(
              h('option', { value: pr.name }, [
                `${pr.name} (factor ${pr.factor})`,
              ]),
            );
          }
          presentationSelect.disabled = false;
        }
      } catch {
        if (state.reqId !== thisReqId) return;
        presentationSelect.innerHTML = '';
        presentationSelect.appendChild(
          h('option', { value: '' }, ['⚠️ Error cargando presentaciones']),
        );
      }
      recalc();
    });

    presentationSelect.addEventListener('change', () => {
      state.presentationName = presentationSelect.value;
      const pr = state.presentations.find(
        (p) => p.name === state.presentationName,
      );
      state.factor = pr ? Number(pr.factor) || 0 : 0;
      recalc();
    });

    // Live calc on any numeric change
    for (const inp of [qtyInput, unitCostInput, ivaInput]) {
      inp.addEventListener('input', recalc);
    }

    itemsContainer.appendChild(rowEl);
    updateItemsCount();
  };

  const updateItemsCount = () => {
    itemsCountEl.textContent =
      rowStates.length === 1 ? '1 ítem' : `${rowStates.length} ítems`;
  };

  // ============================================================
  // Submit
  // ============================================================

  const submitBtn = h('button', { class: 'btn btn--primary', type: 'submit' }, [
    'Registrar compra',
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

  const validateAndSubmit = async (e) => {
    e.preventDefault();
    setError('');
    fiscal.clearErrors();
    metadata.clearErrors();

    // 1) Fiscal — validación cliente
    const fv = fiscal.getValues();
    if (!fv.supplier_legal_name) {
      fiscal.markInvalid('supplier_legal_name');
      setError('Razón social del proveedor es obligatoria.');
      return;
    }
    if (!fv.supplier_rif) {
      fiscal.markInvalid('supplier_rif');
      setError('RIF del proveedor es obligatorio.');
      return;
    }
    if (!isValidRif(fv.supplier_rif)) {
      fiscal.markInvalid('supplier_rif');
      setError('RIF inválido. Formato: J-12345678-9.');
      return;
    }
    if (!fv.invoice_number) {
      fiscal.markInvalid('invoice_number');
      setError('N° de factura es obligatorio.');
      return;
    }
    if (!fv.control_number) {
      fiscal.markInvalid('control_number');
      setError('N° de control es obligatorio.');
      return;
    }
    if (!isValidControlNumber(fv.control_number)) {
      fiscal.markInvalid('control_number');
      setError('N° de control inválido. Formato SENIAT: 00-12345678.');
      return;
    }
    if (!fv.issue_date || !isValidIsoDate(fv.issue_date)) {
      fiscal.markInvalid('issue_date');
      setError('Fecha de emisión inválida.');
      return;
    }

    // 2) Items — al menos 1 válido
    const items = [];
    for (const s of rowStates) {
      const qtyPres = Number(s.qtyInput.value);
      const unitCost = Number(s.unitCostInput.value);
      const iva = Number(s.ivaInput.value) || 0;
      if (
        !s.productId ||
        !s.presentationName ||
        !(qtyPres > 0) ||
        Number.isNaN(unitCost) ||
        unitCost < 0
      ) {
        continue; // ignorar filas vacías/incompletas
      }
      items.push({
        product_id: Number(s.productId),
        presentation: s.presentationName,
        qty_presentation: qtyPres,
        unit_cost: unitCost,
        iva_rate: iva,
      });
    }
    if (items.length === 0) {
      setError(
        'Agrega al menos un ítem completo (producto, presentación, cantidad, costo).',
      );
      return;
    }

    // 3) Metadata — validar duplicados
    const metaVal = metadata.validate();
    if (!metaVal.valid) {
      setError(
        `Metadatos inválidos: ${metaVal.errors.map((x) => x.message).join(' · ')}`,
      );
      return;
    }
    const metadataPayload = metadata.getValues();

    // 4) Opcionales
    const freight = Number(freightInput.value) || 0;
    const currency = (currencyInput.value || 'VES').trim().toUpperCase();
    const exchangeRaw = exchangeInput.value.trim();
    const exchange_rate = exchangeRaw === '' ? null : Number(exchangeRaw);

    // 5) Payload
    const payload = {
      ...fv,
      items,
      metadata: metadataPayload,
      freight_cost: freight,
      currency_code: currency,
      exchange_rate,
    };

    // 6) Submit
    submitBtn.disabled = true;
    submitBtn.textContent = 'Registrando...';
    try {
      await opts.onSubmit?.(payload);
      // Éxito: controller navega a detalle. No restauramos botón.
    } catch (err) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Registrar compra';

      // Mark fields por backend
      if (Array.isArray(err?.fields)) {
        for (const f of err.fields) {
          if (!f.field) continue;
          if (f.field.startsWith('items[')) {
            // items[N].campo — marcar el input correspondiente
            const m = f.field.match(/^items\[(\d+)\]\.(.+)$/);
            if (m) {
              const idx = Number(m[1]);
              const state = rowStates[idx];
              if (state) {
                if (m[2] === 'qty_presentation')
                  state.qtyInput.setAttribute('aria-invalid', 'true');
                else if (m[2] === 'unit_cost')
                  state.unitCostInput.setAttribute('aria-invalid', 'true');
                else if (m[2] === 'iva_rate')
                  state.ivaInput.setAttribute('aria-invalid', 'true');
              }
            }
          } else if (
            f.field.startsWith('supplier_') ||
            f.field === 'invoice_number' ||
            f.field === 'control_number' ||
            f.field === 'issue_date'
          ) {
            fiscal.markInvalid(f.field);
          }
        }
      }
      // Mensaje legible
      if (err?.code === 'DUPLICATE_INVOICE') {
        fiscal.markInvalid('invoice_number');
        setError('Esta factura ya fue registrada para este proveedor.');
      } else {
        setError(
          humanizeError(
            err?.code,
            err?.message || 'Error al registrar la compra.',
          ),
        );
      }
    }
  };

  // ============================================================
  // Estructura del form
  // ============================================================

  // Iniciar con 1 fila
  addItemRow();

  const form = h(
    'form',
    { class: 'form', novalidate: true, onSubmit: validateAndSubmit },
    [
      errorBox,
      h('div', { class: 'card' }, [
        h('div', { class: 'card__header' }, [
          h('h2', { class: 'card__title' }, ['Bloque fiscal (obligatorio)']),
        ]),
        fiscal.el,
      ]),
      h('div', { class: 'card' }, [
        h('div', { class: 'card__header' }, [
          h('h2', { class: 'card__title' }, ['Ítems']),
          itemsCountEl,
        ]),
        itemsContainer,
        h(
          'button',
          {
            class: 'btn btn--ghost btn--sm',
            type: 'button',
            style: { marginTop: '0.75rem' },
            onClick: () => {
              addItemRow();
              recalc();
            },
          },
          ['+ Añadir ítem'],
        ),
      ]),
      h('div', { class: 'card' }, [
        h('div', { class: 'card__header' }, [
          h('h2', { class: 'card__title' }, ['Opcionales']),
        ]),
        h('div', { class: 'form-row form-row--2' }, [
          h('div', { class: 'form-field' }, [
            h('label', { class: 'form-label', for: 'pf-freight' }, [
              'Flete total',
            ]),
            freightInput,
            h('p', { class: 'form-hint' }, [
              'Se prorratea por valor entre los ítems',
            ]),
          ]),
          h('div', { class: 'form-field' }, [
            h('label', { class: 'form-label', for: 'pf-currency' }, ['Moneda']),
            currencyInput,
          ]),
        ]),
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label', for: 'pf-exchange' }, [
            'Tasa de cambio (opcional)',
          ]),
          exchangeInput,
        ]),
      ]),
      metadata.el,
      totalsContainer,
      h('div', { class: 'page-actions' }, [submitBtn, cancelBtn]),
    ],
  );

  // Listeners para recalc en freight
  freightInput.addEventListener('input', recalc);

  const wrapper = h('div', { class: 'page' }, [
    h('div', { class: 'page-header' }, [
      h('h1', { class: 'page-title' }, ['Nueva compra']),
    ]),
    products.length === 0
      ? h('div', { class: 'card' }, [
          h('div', { class: 'empty-state' }, [
            h('h2', { class: 'empty-state__title' }, ['Sin productos']),
            h('p', { class: 'empty-state__hint' }, [
              'Primero debes crear al menos un producto en el catálogo. ',
              h('a', { href: '#/products/new' }, ['Crear producto →']),
            ]),
          ]),
        ])
      : form,
  ]);

  mount.appendChild(wrapper);

  // Cálculo inicial
  recalc();
};

export default renderPurchaseForm;
