/**
 * @file /public/js/utils/dom.js
 * @description Helpers genéricos de DOM. Solo las vistas (y layouts) los usan.
 * Los modelos nunca deben importar este archivo.
 */

/**
 * Crea un elemento HTML con atributos y children.
 * @param {string} tag
 * @param {Record<string, unknown>} [attrs]
 * @param {Array<Node|string|null|undefined>} [children]
 * @returns {HTMLElement}
 */
export const h = (tag, attrs = {}, children = []) => {
  const el = document.createElement(tag);

  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === 'style' && typeof value === 'object') {
      Object.assign(el.style, value);
    } else if (key === 'html') {
      el.innerHTML = value;
    } else if (value === true) {
      el.setAttribute(key, '');
    } else {
      el.setAttribute(key, String(value));
    }
  }

  for (const child of [].concat(children)) {
    if (child === null || child === undefined || child === false) continue;
    if (typeof child === 'string' || typeof child === 'number') {
      el.appendChild(document.createTextNode(String(child)));
    } else if (child instanceof Node) {
      el.appendChild(child);
    }
  }

  // Auto-label para tablas responsive (usado por el CSS mobile).
  // Cuando se construye una <table> con h(), copia los textos de <thead> th
  // como data-label en cada <td> del <tbody>, para que el CSS pueda mostrar
  // "Label: value" en cada fila al apilarla como tarjeta en móvil.
  if (tag === 'table') {
    const thead = el.querySelector('thead');
    const tbody = el.querySelector('tbody');
    if (thead && tbody) {
      const labels = Array.from(thead.querySelectorAll('th')).map((th) =>
        th.textContent.trim(),
      );
      if (labels.length > 0) {
        tbody.querySelectorAll('tr').forEach((tr) => {
          Array.from(tr.children).forEach((cell, i) => {
            if (cell.tagName === 'TD' && !cell.hasAttribute('data-label')) {
              cell.setAttribute('data-label', labels[i] || '');
            }
          });
        });
      }
    }
  }

  return el;
};

/** @param {string} sel @param {ParentNode} [root] */
export const qs = (sel, root = document) => root.querySelector(sel);

/** @param {string} sel @param {ParentNode} [root] */
export const qsa = (sel, root = document) =>
  Array.from(root.querySelectorAll(sel));

/** Limpia todos los hijos de un nodo. */
export const clear = (el) => {
  while (el.firstChild) el.removeChild(el.firstChild);
};

/** Reemplaza el contenido de `el` con `children`. */
export const render = (el, children) => {
  clear(el);
  for (const child of [].concat(children)) {
    if (child === null || child === undefined || child === false) continue;
    if (typeof child === 'string' || typeof child === 'number') {
      el.appendChild(document.createTextNode(String(child)));
    } else if (child instanceof Node) {
      el.appendChild(child);
    }
  }
};

/** Muestra u oculta un elemento con el atributo nativo `hidden`. */
export const setVisible = (el, visible) => {
  if (visible) el.removeAttribute('hidden');
  else el.setAttribute('hidden', '');
};
