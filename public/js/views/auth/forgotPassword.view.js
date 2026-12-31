/**
 * @file /public/js/views/auth/forgotPassword.view.js
 * @description Vista de "recuperar contraseña". Solo renderiza.
 * El controller maneja éxito (toast + redirect a /login) y errores.
 */

import { h, clear } from '../../utils/dom.js';
import { createIcon } from '../../utils/icons.js';
import { humanizeError, isValidEmail } from '../../utils/validators.js';
import {
  renderAuthShell,
  createIconInput,
  createAuthAlert,
} from './_authLayout.js';

/**
 * @param {HTMLElement} mount
 * @param {{ onSubmit?: (data: { email: string }) => Promise<void> }} [opts]
 */
export const renderForgotPassword = (mount, opts = {}) => {
  clear(mount);

  const alert = createAuthAlert();

  const { wrapper: emailGroup, input: emailInput } = createIconInput('mail', {
    type: 'email',
    id: 'forgot-email',
    name: 'email',
    placeholder: 'tu@correo.com',
    autocomplete: 'username',
    required: true,
    autofocus: true,
  });

  const submitBtn = h(
    'button',
    { class: 'btn btn--primary btn--lg btn--block', type: 'submit' },
    ['Enviar instrucciones'],
  );

  const setError = (msg) => {
    alert.setError(msg);
    if (!msg) emailInput.removeAttribute('aria-invalid');
  };

  const setLoading = (loading) => {
    submitBtn.disabled = loading;
    submitBtn.textContent = loading ? 'Enviando...' : 'Enviar instrucciones';
  };

  const form = h(
    'form',
    {
      class: 'form',
      novalidate: true,
      onSubmit: async (e) => {
        e.preventDefault();
        setError('');

        const email = emailInput.value.trim();
        if (!email) {
          emailInput.setAttribute('aria-invalid', 'true');
          setError('Ingresa tu correo electrónico.');
          return;
        }
        if (!isValidEmail(email)) {
          emailInput.setAttribute('aria-invalid', 'true');
          setError('El formato del correo electrónico no es válido.');
          return;
        }

        setLoading(true);
        try {
          await opts.onSubmit?.({ email });
        } catch (err) {
          setError(
            humanizeError(
              err?.code,
              err?.message || 'Error al solicitar recuperación.',
            ),
          );
          setLoading(false);
        }
      },
    },
    [
      alert.el,
      h('div', { class: 'form-field' }, [
        h(
          'label',
          { class: 'form-label form-label--required', for: 'forgot-email' },
          ['Correo electrónico'],
        ),
        emailGroup,
      ]),
      submitBtn,
    ],
  );

  const backLink = h('a', { class: 'auth-link', href: '#/login' }, [
    createIcon('arrowLeft', { size: 15 }),
    'Volver al inicio de sesión',
  ]);

  const page = renderAuthShell({
    badge: 'Recuperación de cuenta',
    badgeIcon: 'keyRound',
    title: 'Recuperar contraseña',
    subtitle:
      'Ingresa tu correo y te enviaremos un enlace temporal si está registrado.',
    content: [form],
    footerNote: backLink,
  });

  mount.appendChild(page);
};

export default renderForgotPassword;
