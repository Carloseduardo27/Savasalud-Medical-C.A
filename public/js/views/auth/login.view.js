/**
 * @file /public/js/views/auth/login.view.js
 * @description Vista de login. Solo renderiza. El controller (authController
 * .loginPage) le pasa onSubmit y maneja el éxito (toast + redirect). La vista
 * captura errores del callback y los muestra inline.
 */

import { h, clear } from '../../utils/dom.js';
import { humanizeError, isValidEmail } from '../../utils/validators.js';
import {
  renderAuthShell,
  createIconInput,
  createPasswordInput,
  createAuthAlert,
} from './_authLayout.js';

/**
 * @param {HTMLElement} mount
 * @param {{ onSubmit?: (data: { email: string, password: string }) => Promise<void> }} [opts]
 */
export const renderLogin = (mount, opts = {}) => {
  clear(mount);

  const alert = createAuthAlert();

  const { wrapper: emailGroup, input: emailInput } = createIconInput('mail', {
    type: 'email',
    id: 'login-email',
    name: 'email',
    placeholder: 'tu@correo.com',
    autocomplete: 'username',
    required: true,
    autofocus: true,
  });

  const { wrapper: passwordGroup, input: passwordInput } = createPasswordInput({
    id: 'login-password',
    name: 'password',
    placeholder: '••••••••',
    autocomplete: 'current-password',
    required: true,
  });

  const submitBtn = h(
    'button',
    { class: 'btn btn--primary btn--lg btn--block', type: 'submit' },
    ['Iniciar sesión'],
  );

  const setError = (msg) => {
    alert.setError(msg);
    if (!msg) {
      emailInput.removeAttribute('aria-invalid');
      passwordInput.removeAttribute('aria-invalid');
    }
  };

  const setLoading = (loading) => {
    submitBtn.disabled = loading;
    submitBtn.textContent = loading ? 'Ingresando...' : 'Iniciar sesión';
  };

  const form = h(
    'form',
    {
      class: 'form login-form',
      novalidate: true,
      onSubmit: async (e) => {
        e.preventDefault();
        setError('');

        const email = emailInput.value.trim();
        const password = passwordInput.value;

        if (!email || !password) {
          if (!email) emailInput.setAttribute('aria-invalid', 'true');
          if (!password) passwordInput.setAttribute('aria-invalid', 'true');
          setError('Ingresa tu correo electrónico y contraseña.');
          return;
        }

        if (!isValidEmail(email)) {
          emailInput.setAttribute('aria-invalid', 'true');
          setError('El formato del correo electrónico no es válido.');
          return;
        }

        setLoading(true);
        try {
          await opts.onSubmit?.({ email, password });
        } catch (err) {
          if (Array.isArray(err?.fields)) {
            for (const f of err.fields) {
              if (f.field === 'email')
                emailInput.setAttribute('aria-invalid', 'true');
              if (f.field === 'password')
                passwordInput.setAttribute('aria-invalid', 'true');
            }
          }
          setError(
            humanizeError(
              err?.code,
              err?.message || 'Error al iniciar sesión.',
            ),
          );
          setLoading(false);
          passwordInput.focus();
        }
      },
    },
    [
      alert.el,
      h('div', { class: 'form-field' }, [
        h(
          'label',
          { class: 'form-label form-label--required', for: 'login-email' },
          ['Correo electrónico'],
        ),
        emailGroup,
      ]),
      h('div', { class: 'form-field' }, [
        h('div', { class: 'form-field__header' }, [
          h(
            'label',
            { class: 'form-label form-label--required', for: 'login-password' },
            ['Contraseña'],
          ),
          h(
            'a',
            { class: 'auth-link auth-link--xs', href: '#/forgot-password' },
            ['¿Olvidaste tu contraseña?'],
          ),
        ]),
        passwordGroup,
      ]),
      submitBtn,
    ],
  );

  const page = renderAuthShell({
    badge: 'Acceso administrativo',
    badgeIcon: 'shieldCheck',
    title: 'Bienvenido de nuevo',
    subtitle: 'Inicia sesión con tu cuenta de administrador para continuar.',
    content: [form],
    footerNote: 'Acceso exclusivo para socios y administradores autorizados.',
  });

  mount.appendChild(page);
};

export default renderLogin;
