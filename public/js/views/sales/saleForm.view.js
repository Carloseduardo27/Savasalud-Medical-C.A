/**
 * @file /public/js/views/sales/saleForm.view.js
 * @description Vista del formulario de nueva venta. Búsqueda de producto
 * por SKU/barcode/nombre + selección de presentación + carrito + validación
 * de stock en vivo + totales + submit.
 *
 * Compras/ventas son INMUTABLES — este form solo hace POST. No hay edit.
 *
 * Regla crítica: SIN iva_rate en items de venta (a diferencia de compras).
 * El costo PEPS viene del backend (no se calcula en cliente).
 */

import { h, clear } from '../../utils/dom.js';
import { formatCurrency, formatNumber } from '../../utils/format.js';
import { humanizeError } from '../../utils/validators.js';

/**
 * @param {HTMLElement} mount
 * @param {{
 *   customers?: Array<{ id: number, name: string, rif?: string|null }>,
 *   onSearchProducts?: (term: string) => Promise<Array<object>>,
 *   onLoadPresentations?: (productId: number|string) => Promise<Array<{ id:number, name:string, factor:number }>>,
 *   onSubmit?: (data: object) => Promise<void>,
 *   onCancel?: () => void,
 * }} [opts]
 */
export const renderSaleForm = (mount, opts = {}) => {
  clear(mount);
  const customers = Array.isArray(opts.customers) ? opts.customers : [];

  // ==== Error box global ====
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

  // ==== Estado ====
  let selectedProduct = null; // { product_id, sku, name, qty_available, stock_status, base_unit }
  let presentations = []; // [{ id, name, factor }]
  let selectedPresentation = null; // { id, name, factor }
  const cart = []; // [{ product_id, product_sku, product_name, presentation, factor, qty_presentation, unit_price, subtotal }]
  let debounceTimer = null;
  let searchReqId = 0;

  // ============================================================
  // 1. Búsqueda de producto (con debounce)
  // ============================================================

  const searchInput = h('input', {
    class: 'form-input',
    type: 'search',
    id: 'sale-search',
    placeholder: 'Buscar por SKU, código de barras o nombre...',
    autocomplete: 'off',
    autofocus: true,
  });

  const searchResultsContainer = h('div', {
    style: {
      display: 'none',
      marginTop: '0.5rem',
      border: '1px solid var(--color-border-strong)',
      borderRadius: 'var(--radius-md)',
      background: 'var(--color-bg-elevated)',
      maxHeight: '300px',
      overflowY: 'auto',
      boxShadow: 'var(--shadow-md)',
    },
  });

  const renderSearchResults = (results) => {
    clear(searchResultsContainer);

    if (!Array.isArray(results) || results.length === 0) {
      searchResultsContainer.appendChild(
        h(
          'div',
          {
            style: {
              padding: '0.75rem',
              fontSize: '0.875rem',
              color: 'var(--color-text-muted)',
            },
          },
          ['Sin resultados. Prueba con otro SKU o nombre.'],
        ),
      );
      searchResultsContainer.style.display = 'block';
      return;
    }

    for (const r of results) {
      const stockStatus = r.stock_status || 'ok';
      const badgeClass =
        stockStatus === 'ok'
          ? 'badge--success'
          : stockStatus === 'zero'
            ? 'badge--danger'
            : 'badge--warning';

      const stockLabel =
        stockStatus === 'zero'
          ? `Sin stock`
          : `Stock: ${formatNumber(r.qty_available, 4)} ${r.base_unit || 'UND'}`;

      const item = h(
        'button',
        {
          type: 'button',
          style: {
            display: 'block',
            width: '100%',
            textAlign: 'left',
            padding: '0.625rem 0.75rem',
            background: 'transparent',
            border: 'none',
            borderBottom: '1px solid var(--color-border)',
            cursor: 'pointer',
            color: 'var(--color-text)',
          },
          onClick: () => selectProduct(r),
        },
        [
          h(
            'div',
            {
              style: {
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.5rem',
              },
            },
            [
              h('span', { style: { fontWeight: 500 } }, [
                `${r.sku || '?'} — ${r.name || '?'}`,
              ]),
              h('span', { class: `badge ${badgeClass}` }, [stockLabel]),
            ],
          ),
          r.category
            ? h(
                'div',
                {
                  style: {
                    fontSize: '0.75rem',
                    color: 'var(--color-text-muted)',
                    marginTop: '0.125rem',
                  },
                },
                [r.category],
              )
            : null,
        ].filter(Boolean),
      );

      searchResultsContainer.appendChild(item);
    }

    searchResultsContainer.style.display = 'block';
  };

  searchInput.addEventListener('input', () => {
    const term = searchInput.value.trim();
    if (debounceTimer) clearTimeout(debounceTimer);

    if (!term) {
      searchResultsContainer.style.display = 'none';
      clear(searchResultsContainer);
      return;
    }

    debounceTimer = setTimeout(async () => {
      const thisReqId = ++searchReqId;
      try {
        const results = await opts.onSearchProducts?.(term);
        if (searchReqId !== thisReqId) return; // stale
        renderSearchResults(results);
      } catch (err) {
        if (searchReqId !== thisReqId) return;
        renderSearchResults([]);
      }
    }, 250);
  });

  // ============================================================
  // 2. Selección de producto → carga de presentaciones
  // ============================================================

  const itemBuilderCard = h('div', {
    class: 'card',
    style: { display: 'none' }, // oculto hasta que haya producto seleccionado
  });

  let presentationSelect;
  let qtyInput;
  let priceInput;
  let previewBox;
  let addToCartBtn;

  const selectProduct = async (product) => {
    selectedProduct = product;
    selectedPresentation = null;
    presentations = [];

    // Cerrar dropdown de búsqueda
    searchResultsContainer.style.display = 'none';
    clear(searchResultsContainer);
    searchInput.value = '';
    setError('');

    // Mostrar item builder
    itemBuilderCard.style.display = 'block';

    // Rebuild item builder (para refrescar el form con el nuevo producto)
    rebuildItemBuilder();

    // Cargar presentaciones
    presentationSelect.innerHTML = '';
    presentationSelect.appendChild(h('option', { value: '' }, ['Cargando...']));
    presentationSelect.disabled = true;

    try {
      const pres = await opts.onLoadPresentations?.(product.product_id);
      presentations = Array.isArray(pres) ? pres : [];

      presentationSelect.innerHTML = '';
      if (presentations.length === 0) {
        presentationSelect.appendChild(
          h('option', { value: '' }, ['⚠️ Producto sin presentaciones']),
        );
        presentationSelect.disabled = true;
      } else {
        presentationSelect.appendChild(
          h('option', { value: '' }, ['— Selecciona presentación —']),
        );
        for (const pr of presentations) {
          presentationSelect.appendChild(
            h('option', { value: pr.name }, [
              `${pr.name} (factor ${pr.factor})`,
            ]),
          );
        }
        presentationSelect.disabled = false;
      }
    } catch {
      presentationSelect.innerHTML = '';
      presentationSelect.appendChild(
        h('option', { value: '' }, ['⚠️ Error cargando presentaciones']),
      );
    }

    updateItemPreview();
  };

  const rebuildItemBuilder = () => {
    if (!selectedProduct) return;
    clear(itemBuilderCard);

    const p = selectedProduct;
    const stockBadgeClass =
      p.stock_status === 'ok'
        ? 'badge--success'
        : p.stock_status === 'zero'
          ? 'badge--danger'
          : 'badge--warning';

    // Header con producto seleccionado
    const header = h('div', { class: 'card__header' }, [
      h('h2', { class: 'card__title' }, [`${p.sku} — ${p.name}`]),
      h('span', { class: `badge ${stockBadgeClass}` }, [
        p.stock_status === 'zero'
          ? 'Sin stock'
          : `Stock: ${formatNumber(p.qty_available, 4)} ${p.base_unit || 'UND'}`,
      ]),
    ]);

    presentationSelect = h('select', {
      class: 'form-select',
      disabled: true,
    });

    qtyInput = h('input', {
      class: 'form-input',
      type: 'number',
      step: '0.0001',
      min: '0.0001',
      placeholder: 'Cantidad',
    });
    qtyInput.addEventListener('input', updateItemPreview);

    priceInput = h('input', {
      class: 'form-input',
      type: 'number',
      step: '0.0001',
      min: '0',
      placeholder: 'Precio por presentación',
    });
    priceInput.addEventListener('input', updateItemPreview);

    presentationSelect.addEventListener('change', () => {
      const name = presentationSelect.value;
      selectedPresentation = presentations.find((x) => x.name === name) || null;
      updateItemPreview();
    });

    previewBox = h('div', {
      style: {
        marginTop: '0.75rem',
        padding: '0.75rem',
        background: 'var(--color-bg-subtle)',
        borderRadius: 'var(--radius-md)',
        fontFamily: 'var(--font-mono)',
        fontSize: '0.75rem',
        color: 'var(--color-text-muted)',
      },
    });

    addToCartBtn = h(
      'button',
      {
        class: 'btn btn--primary',
        type: 'button',
        onClick: addToCart,
      },
      ['+ Agregar al carrito'],
    );

    const cancelSelectedBtn = h(
      'button',
      {
        class: 'btn btn--ghost',
        type: 'button',
        onClick: () => {
          selectedProduct = null;
          selectedPresentation = null;
          presentations = [];
          itemBuilderCard.style.display = 'none';
          searchInput.value = '';
          searchInput.focus();
        },
      },
      ['Cancelar'],
    );

    itemBuilderCard.appendChild(header);
    itemBuilderCard.appendChild(
      h('div', { class: 'form-row form-row--2' }, [
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label form-label--required' }, [
            'Presentación',
          ]),
          presentationSelect,
        ]),
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label form-label--required' }, [
            'Cantidad',
          ]),
          qtyInput,
        ]),
      ]),
    );
    itemBuilderCard.appendChild(
      h('div', { class: 'form-field', style: { marginTop: '0.75rem' } }, [
        h('label', { class: 'form-label form-label--required' }, [
          'Precio unitario',
        ]),
        priceInput,
        h('p', { class: 'form-hint' }, [
          'Precio por presentación (no por unidad base)',
        ]),
      ]),
    );
    itemBuilderCard.appendChild(previewBox);
    itemBuilderCard.appendChild(
      h('div', { class: 'page-actions', style: { marginTop: '0.75rem' } }, [
        addToCartBtn,
        cancelSelectedBtn,
      ]),
    );
  };

  const updateItemPreview = () => {
    if (!previewBox || !selectedProduct) return;

    const qtyPres = Number(qtyInput?.value) || 0;
    const unitPrice = Number(priceInput?.value) || 0;
    const factor = Number(selectedPresentation?.factor) || 0;

    if (qtyPres <= 0 || !selectedPresentation) {
      previewBox.textContent = 'Selecciona presentación e ingresa cantidad.';
      previewBox.style.color = 'var(--color-text-muted)';
      return;
    }

    const qtyBase = qtyPres * factor;
    const subtotal = qtyPres * unitPrice;
    const stockAvailable = Number(selectedProduct.qty_available) || 0;

    const lines = [];
    lines.push(
      `Cantidad base: ${formatNumber(qtyBase, 4)} ${selectedProduct.base_unit || 'UND'}`,
    );
    lines.push(`Subtotal: ${formatCurrency(subtotal)}`);

    if (qtyBase > stockAvailable) {
      previewBox.style.color = 'var(--color-danger)';
      previewBox.textContent =
        `⚠️ Stock insuficiente (disponible: ${formatNumber(stockAvailable, 4)} ${selectedProduct.base_unit || 'UND'})\n` +
        lines.join('\n');
    } else {
      previewBox.style.color = 'var(--color-text-muted)';
      previewBox.textContent = lines.join('\n');
    }
  };

  // ============================================================
  // 3. Carrito
  // ============================================================

  const addToCart = () => {
    setError('');
    if (!selectedProduct) {
      setError('Selecciona un producto primero.');
      return;
    }
    if (!selectedPresentation) {
      setError('Selecciona una presentación.');
      return;
    }
    const qtyPres = Number(qtyInput.value);
    const unitPrice = Number(priceInput.value);
    if (!(qtyPres > 0)) {
      setError('La cantidad debe ser mayor a 0.');
      return;
    }
    if (Number.isNaN(unitPrice) || unitPrice < 0) {
      setError('El precio unitario debe ser >= 0.');
      return;
    }

    cart.push({
      product_id: Number(selectedProduct.product_id),
      product_sku: selectedProduct.sku,
      product_name: selectedProduct.name,
      base_unit: selectedProduct.base_unit || 'UND',
      presentation: selectedPresentation.name,
      factor: Number(selectedPresentation.factor) || 0,
      qty_presentation: qtyPres,
      unit_price: unitPrice,
      subtotal: qtyPres * unitPrice,
    });

    renderCart();
    recalcTotals();

    // Reset builder
    selectedProduct = null;
    selectedPresentation = null;
    presentations = [];
    itemBuilderCard.style.display = 'none';
    searchInput.value = '';
    searchInput.focus();
  };

  const removeFromCart = (index) => {
    cart.splice(index, 1);
    renderCart();
    recalcTotals();
  };

  const cartContainer = h('div', {});

  const renderCart = () => {
    clear(cartContainer);

    if (cart.length === 0) {
      cartContainer.appendChild(
        h('div', { class: 'card' }, [
          h('div', { class: 'empty-state' }, [
            h('h3', { class: 'empty-state__title' }, ['Carrito vacío']),
            h('p', { class: 'empty-state__hint' }, [
              'Busca un producto arriba para agregarlo a la venta.',
            ]),
          ]),
        ]),
      );
      return;
    }

    const rows = cart.map((it, idx) =>
      h('tr', {}, [
        h('td', { style: { fontFamily: 'var(--font-mono)' } }, [
          it.product_sku,
        ]),
        h('td', {}, [it.product_name]),
        h('td', {}, [it.presentation]),
        h('td', { class: 'num' }, [formatNumber(it.qty_presentation, 4)]),
        h('td', { class: 'num' }, [formatNumber(it.factor, 4)]),
        h('td', { class: 'num' }, [formatCurrency(it.unit_price)]),
        h('td', { class: 'num' }, [formatCurrency(it.subtotal)]),
        h('td', {}, [
          h(
            'button',
            {
              class: 'btn btn--ghost btn--sm',
              type: 'button',
              'aria-label': `Quitar ${it.product_name}`,
              onClick: () => removeFromCart(idx),
            },
            ['×'],
          ),
        ]),
      ]),
    );

    cartContainer.appendChild(
      h('div', { class: 'card' }, [
        h('div', { class: 'card__header' }, [
          h('h2', { class: 'card__title' }, [`Carrito (${cart.length})`]),
        ]),
        h('div', { class: 'table-wrapper' }, [
          h('table', { class: 'table' }, [
            h('thead', {}, [
              h('tr', {}, [
                h('th', {}, ['SKU']),
                h('th', {}, ['Producto']),
                h('th', {}, ['Presentación']),
                h('th', { class: 'num' }, ['Cantidad']),
                h('th', { class: 'num' }, ['Factor']),
                h('th', { class: 'num' }, ['Precio unit.']),
                h('th', { class: 'num' }, ['Subtotal']),
                h('th', {}, ['']),
              ]),
            ]),
            h('tbody', {}, rows),
          ]),
        ]),
      ]),
    );
  };

  // ============================================================
  // 4. Opcionales + Totales
  // ============================================================

  const customerSelect = h('select', {
    class: 'form-select',
    id: 'sale-customer',
  });
  customerSelect.appendChild(h('option', { value: '' }, ['— Sin cliente —']));
  for (const c of customers) {
    customerSelect.appendChild(
      h('option', { value: String(c.id) }, [
        c.rif ? `${c.name} (${c.rif})` : c.name,
      ]),
    );
  }

  const discountInput = h('input', {
    class: 'form-input',
    type: 'number',
    id: 'sale-discount',
    step: '0.0001',
    min: '0',
    value: '0',
    placeholder: '0',
  });

  const notesInput = h('textarea', {
    class: 'form-textarea',
    id: 'sale-notes',
    rows: '3',
    placeholder:
      'Notas opcionales (ej: datos de facturación, referencia de pedido)',
  });

  const totalsCard = h('div', { class: 'card' });

  const recalcTotals = () => {
    clear(totalsCard);
    const subtotal = cart.reduce((s, it) => s + it.subtotal, 0);
    const discount = Number(discountInput.value) || 0;
    const total = Math.max(subtotal - discount, 0);

    totalsCard.appendChild(
      h('div', { class: 'card__header' }, [
        h('h2', { class: 'card__title' }, ['Totales']),
      ]),
    );

    const row = (label, value, bold = false) =>
      h(
        'div',
        {
          style: {
            display: 'flex',
            justifyContent: 'space-between',
            padding: bold ? '0.5rem 0' : '0.25rem 0',
            fontWeight: bold ? '700' : '400',
            fontSize: bold ? '1.05rem' : '0.875rem',
            borderTop: bold ? '1px solid var(--color-border)' : 'none',
            marginTop: bold ? '0.25rem' : '0',
          },
        },
        [
          h('span', {}, [label]),
          h('span', { style: { fontFamily: 'var(--font-mono)' } }, [value]),
        ],
      );

    totalsCard.appendChild(
      h('div', { style: { marginTop: '0.5rem' } }, [
        row('Subtotal', formatCurrency(subtotal)),
        row('Descuento', formatCurrency(discount)),
        row('TOTAL', formatCurrency(total), true),
      ]),
    );
  };
  discountInput.addEventListener('input', recalcTotals);

  // ============================================================
  // 5. Submit
  // ============================================================

  const submitBtn = h('button', { class: 'btn btn--primary', type: 'submit' }, [
    'Registrar venta',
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (cart.length === 0) {
      setError('Agrega al menos un producto al carrito.');
      return;
    }

    const customerVal = customerSelect.value;
    const customer_id = customerVal ? Number(customerVal) : null;
    const discount = Number(discountInput.value) || 0;
    const notes = notesInput.value.trim() || null;

    if (
      customer_id !== null &&
      (!Number.isInteger(customer_id) || customer_id < 1)
    ) {
      setError('Cliente inválido.');
      return;
    }

    const items = cart.map((it) => ({
      product_id: it.product_id,
      presentation: it.presentation,
      qty_presentation: it.qty_presentation,
      unit_price: it.unit_price,
    }));

    const payload = {
      items,
      ...(customer_id !== null ? { customer_id } : {}),
      ...(discount > 0 ? { discount } : {}),
      ...(notes ? { notes } : {}),
    };

    submitBtn.disabled = true;
    submitBtn.textContent = 'Registrando...';

    try {
      await opts.onSubmit?.(payload);
      // Éxito: controller navega. No restauramos botón.
    } catch (err) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Registrar venta';

      // Errores específicos
      if (err?.code === 'INSUFFICIENT_STOCK') {
        setError(
          'Stock insuficiente: uno o más productos ya no tienen stock suficiente. Revisa tu carrito y vuelve a intentar.',
        );
      } else if (err?.code === 'PRESENTATION_NOT_FOUND') {
        setError('Una presentación ya no existe. Revisa el carrito.');
      } else if (err?.code === 'PRODUCT_NOT_FOUND') {
        setError('Un producto ya no existe o fue eliminado.');
      } else {
        // VALIDATION_FAILED y otros: extraer fields si existen
        let msg = humanizeError(
          err?.code,
          err?.message || 'Error al registrar la venta.',
        );
        if (Array.isArray(err?.fields) && err.fields.length > 0) {
          const details = err.fields
            .map((f) => `${f.field}: ${f.message}`)
            .join(' · ');
          msg = `${msg} (${details})`;
        }
        setError(msg);
      }
    }
  };

  // ============================================================
  // 6. Estructura final
  // ============================================================

  const form = h(
    'form',
    { class: 'form', novalidate: true, onSubmit: handleSubmit },
    [
      errorBox,
      h('div', { class: 'card' }, [
        h('div', { class: 'card__header' }, [
          h('h2', { class: 'card__title' }, ['Buscar producto']),
        ]),
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label', for: 'sale-search' }, [
            'SKU, código de barras o nombre',
          ]),
          searchInput,
          h('p', { class: 'form-hint' }, [
            'La búsqueda muestra solo productos con stock disponible y activos.',
          ]),
        ]),
        searchResultsContainer,
      ]),
      itemBuilderCard,
      cartContainer,
      h('div', { class: 'card' }, [
        h('div', { class: 'card__header' }, [
          h('h2', { class: 'card__title' }, ['Opcionales']),
        ]),
        h('div', { class: 'form-row form-row--2' }, [
          h('div', { class: 'form-field' }, [
            h('label', { class: 'form-label', for: 'sale-customer' }, [
              'Cliente',
            ]),
            customerSelect,
          ]),
          h('div', { class: 'form-field' }, [
            h('label', { class: 'form-label', for: 'sale-discount' }, [
              'Descuento total',
            ]),
            discountInput,
            h('p', { class: 'form-hint' }, ['Se resta del subtotal']),
          ]),
        ]),
        h('div', { class: 'form-field' }, [
          h('label', { class: 'form-label', for: 'sale-notes' }, ['Notas']),
          notesInput,
        ]),
      ]),
      totalsCard,
      h('div', { class: 'page-actions' }, [submitBtn, cancelBtn]),
    ],
  );

  const wrapper = h('div', { class: 'page' }, [
    h('div', { class: 'page-header' }, [
      h('h1', { class: 'page-title' }, ['Nueva venta']),
    ]),
    form,
  ]);

  mount.appendChild(wrapper);

  // Init: render carrito vacío + totales en cero
  renderCart();
  recalcTotals();
};

export default renderSaleForm;
