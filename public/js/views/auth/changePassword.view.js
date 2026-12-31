/**
 * @file /public/js/views/auth/changePassword.view.js
 * @description Vista de "cambiar contraseña" (requiere sesión).
 * Chrome completo (sidebar + header) lo monta el controller.
 */

import { h, clear } from '../../utils/dom.js';
import { createIcon } from '../../utils/icons.js';
import {
  humanizeError,
  validatePasswordStrength,
} from '../../utils/validators.js';
import {
  createPasswordInput,
  createAuthAlert,
  createPasswordRules,
} from './_authLayout.js';

/**
 * @param {HTMLElement} mount
 * @param {{
 *   onSubmit?: (data: { currentPassword: string, newPassword: string }) => Promise<void>
 * }} [opts]
 */
export const renderChangePassword = (mount, opts = {}) => {
  clear(mount);

  const alert = createAuthAlert();
  const rules = createPasswordRules();

  const { wrapper: currentPasswordGroup, input: currentPasswordInput } =
    createPasswordInput({
      id: 'change-current-password',
      name: 'current_password',
      placeholder: '••••••••',
      autocomplete: 'current-password',
      required: true,
      autofocus: true,
    });

  const { wrapper: newPasswordGroup, input: newPasswordInput } =
    createPasswordInput({
      id: 'change-new-password',
      name: 'new_password',
      placeholder: '••••••••',
      autocomplete: 'new-password',
      required: true,
      onInput: () => rules.update(newPasswordInput.value),
    });

  const { wrapper: confirmPasswordGroup, input: confirmPasswordInput } =
    createPasswordInput({
      id: 'change-confirm-password',
      name: 'confirm_password',
      placeholder: '••••••••',
      autocomplete: 'new-password',
      required: true,
    });

  const submitBtn = h(
    'button',
    { class: 'btn btn--primary btn--lg', type: 'submit' },
    ['Guardar nueva contraseña'],
  );

  const cancelLink = h('a', { class: 'btn btn--ghost btn--lg', href: '#/' }, [
    'Cancelar',
  ]);

  const setError = (msg) => {
    alert.setError(msg);
    if (!msg) {
      currentPasswordInput.removeAttribute('aria-invalid');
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

        const currentPassword = currentPasswordInput.value;
        const newPassword = newPasswordInput.value;
        const confirm = confirmPasswordInput.value;

        if (!currentPassword) {
          currentPasswordInput.setAttribute('aria-invalid', 'true');
          setError('Ingresa tu contraseña actual.');
          return;
        }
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
          await opts.onSubmit?.({ currentPassword, newPassword });
        } catch (err) {
          if (Array.isArray(err?.fields)) {
            for (const f of err.fields) {
              if (f.field === 'current_password')
                currentPasswordInput.setAttribute('aria-invalid', 'true');
              if (f.field === 'new_password' || f.field === 'password')
                newPasswordInput.setAttribute('aria-invalid', 'true');
            }
          }
          setError(
            humanizeError(
              err?.code,
              err?.message || 'Error al cambiar la contraseña.',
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
            for: 'change-current-password',
          },
          ['Contraseña actual'],
        ),
        currentPasswordGroup,
      ]),
      h('div', { class: 'form-field' }, [
        h(
          'label',
          {
            class: 'form-label form-label--required',
            for: 'change-new-password',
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
            for: 'change-confirm-password',
          },
          ['Confirmar contraseña'],
        ),
        confirmPasswordGroup,
      ]),
      h('div', { class: 'page-actions', style: { marginTop: '0.5rem' } }, [
        submitBtn,
        cancelLink,
      ]),
    ],
  );

  const wrapper = h('div', { class: 'page' }, [
    h('div', { class: 'page-header' }, [
      h('h1', { class: 'page-title' }, ['Cambiar contraseña']),
    ]),
    h(
      'div',
      { class: 'card', style: { maxWidth: '500px', padding: '1.5rem' } },
      [
        h('div', { class: 'card__header' }, [
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: '0.5rem' } },
            [
              createIcon('keyRound', { size: 18 }),
              h('h2', { class: 'card__title' }, ['Seguridad de la cuenta']),
            ],
          ),
        ]),
        form,
      ],
    ),
  ]);

  mount.appendChild(wrapper);
};

export default renderChangePassword;
