/**
 * @file /public/js/views/auth/resetPassword.view.js
 * @description Vista de "nueva contraseña" con token. Solo renderiza.
 * El token viene de query ?token=xxx (el controller lo extrae del router).
 * Si no hay token, muestra error y no permite enviar.
 */

import { h, clear } from '../../utils/dom.js';
import { createIcon } from '../../utils/icons.js';
import {
  humanizeError,
  validatePasswordStrength,
} from '../../utils/validators.js';
import {
  renderAuthShell,
  createPasswordInput,
  createAuthAlert,
  createPasswordRules,
} from './_authLayout.js';

/**
 * @param {HTMLElement} mount
 * @param {{
 *   token?: string,
 *   onSubmit?: (data: { newPassword: string }) => Promise<void>
 * }} [opts]
 */
export const renderResetPassword = (mount, opts = {}) => {
  clear(mount);

  const token = opts.token || '';

  if (!token) {
    const page = renderAuthShell({
      badge: 'Enlace inválido',
      badgeIcon: 'alertCircle',
      title: 'Enlace inválido o incompleto',
      subtitle:
        'El enlace de recuperación no es válido o ha expirado. Solicita uno nuevo para continuar.',
      content: [
        h(
          'a',
          {
            class: 'btn btn--primary btn--lg btn--block',
            href: '#/forgot-password',
          },
          ['Solicitar nuevo enlace'],
        ),
      ],
      footerNote: h('a', { class: 'auth-link', href: '#/login' }, [
        createIcon('arrowLeft', { size: 15 }),
        'Volver al inicio de sesión',
      ]),
    });

    mount.appendChild(page);
    return;
  }

  const alert = createAuthAlert();
  const rules = createPasswordRules();

  const { wrapper: newPasswordGroup, input: newPasswordInput } =
    createPasswordInput({
      id: 'reset-new-password',
      name: 'new_password',
      placeholder: '••••••••',
      autocomplete: 'new-password',
      required: true,
      autofocus: true,
      onInput: () => rules.update(newPasswordInput.value),
    });

  const { wrapper: confirmPasswordGroup, input: confirmPasswordInput } =
    createPasswordInput({
      id: 'reset-confirm-password',
      name: 'confirm_password',
      placeholder: '••••••••',
      autocomplete: 'new-password',
      required: true,
    });

  const submitBtn = h(
    'button',
    { class: 'btn btn--primary btn--lg btn--block', type: 'submit' },
    ['Guardar nueva contraseña'],
  );

  const setError = (msg) => {
    alert.setError(msg);
    if (!msg) {
      newPasswordInput.removeAttribute('aria-invalid');
      confirmPasswordInput.removeAttribute('aria-invalid');
    }
  };

  const setLoading = (loading) => {
    submitBtn.disabled = loading;
    submitBtn.textContent = loading
      ? 'Guardando...'
      : 'Guardar nueva contraseña';
  };

  const form = h(
    'form',
    {
      class: 'form',
      novalidate: true,
      onSubmit: async (e) => {
        e.preventDefault();
        setError('');

        const newPassword = newPasswordInput.value;
        const confirm = confirmPasswordInput.value;

        if (!newPassword) {
          newPasswordInput.setAttribute('aria-invalid', 'true');
          setError('Ingresa la nueva contraseña.');
          return;
        }

        const strength = validatePasswordStrength(newPassword);
        if (!strength.valid) {
          newPasswordInput.setAttribute('aria-invalid', 'true');
          setError(`Contraseña inválida: ${strength.message}.`);
          return;
        }

        if (newPassword !== confirm) {
          confirmPasswordInput.setAttribute('aria-invalid', 'true');
          setError('Las contraseñas no coinciden.');
          return;
        }

        setLoading(true);
        try {
          await opts.onSubmit?.({ newPassword });
        } catch (err) {
          if (Array.isArray(err?.fields)) {
            for (const f of err.fields) {
              if (f.field === 'new_password' || f.field === 'password')
                newPasswordInput.setAttribute('aria-invalid', 'true');
              if (f.field === 'token')
                setError('El enlace ha expirado o no es válido.');
            }
          }
          setError(
            humanizeError(
              err?.code,
              err?.message || 'Error al guardar la nueva contraseña.',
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
          {
            class: 'form-label form-label--required',
            for: 'reset-new-password',
          },
          ['Nueva contraseña'],
        ),
        newPasswordGroup,
        rules.el,
      ]),
      h('div', { class: 'form-field' }, [
        h(
          'label',
          {
            class: 'form-label form-label--required',
            for: 'reset-confirm-password',
          },
          ['Confirmar contraseña'],
        ),
        confirmPasswordGroup,
      ]),
      submitBtn,
    ],
  );

  const backLink = h('a', { class: 'auth-link', href: '#/login' }, [
    createIcon('arrowLeft', { size: 15 }),
    'Volver al inicio de sesión',
  ]);

  const page = renderAuthShell({
    badge: 'Restablecer acceso',
    badgeIcon: 'keyRound',
    title: 'Nueva contraseña',
    subtitle: 'Elige una contraseña segura para proteger tu cuenta.',
    content: [form],
    footerNote: backLink,
  });

  mount.appendChild(page);
};

export default renderResetPassword;
