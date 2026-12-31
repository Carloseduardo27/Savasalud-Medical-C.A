/**
 * @file /tests/auth.validators.test.js
 * @description Tests unitarios de validadores de auth (sin base de datos).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateLoginPayload,
  validateForgotPayload,
  validateResetPayload,
  validateChangePasswordPayload,
} from '../src/models/validators/auth.validator.js';
import { validatePasswordStrength } from '../src/models/validators/password.validator.js';

test('validateLoginPayload: faltantes → inválido con 2 errores', () => {
  const r = validateLoginPayload({});
  assert.equal(r.valid, false);
  assert.equal(r.errors.length, 2);
  const fields = r.errors.map((e) => e.field);
  assert.deepEqual(fields.sort(), ['email', 'password']);
});

test('validateLoginPayload: email malformado → error solo en email', () => {
  const r = validateLoginPayload({ email: 'no-es-email', password: 'x' });
  assert.equal(r.valid, false);
  assert.equal(r.errors.length, 1);
  assert.equal(r.errors[0].field, 'email');
});

test('validateLoginPayload: válido', () => {
  const r = validateLoginPayload({ email: 'a@b.c', password: 'pass' });
  assert.equal(r.valid, true);
});

test('validateForgotPayload: email ok → válido', () => {
  assert.equal(validateForgotPayload({ email: 'a@b.c' }).valid, true);
});

test('validateForgotPayload: email vacío → inválido', () => {
  assert.equal(validateForgotPayload({}).valid, false);
});

test('validateResetPayload: ok', () => {
  const r = validateResetPayload({ token: 'abc', new_password: 'Password1' });
  assert.equal(r.valid, true);
});

test('validateResetPayload: sin token ni password → 2 errores', () => {
  const r = validateResetPayload({});
  assert.equal(r.errors.length, 2);
});

test('validateChangePasswordPayload: ok', () => {
  const r = validateChangePasswordPayload({
    current_password: 'old',
    new_password: 'Password1',
  });
  assert.equal(r.valid, true);
});

test('validatePasswordStrength: corta → inválido', () => {
  const r = validatePasswordStrength('abc12');
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((m) => m.includes('8 caracteres')));
});

test('validatePasswordStrength: sin número → inválido', () => {
  const r = validatePasswordStrength('sololetras');
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((m) => m.includes('número')));
});

test('validatePasswordStrength: sin letra → inválido', () => {
  const r = validatePasswordStrength('12345678');
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((m) => m.includes('letra')));
});

test('validatePasswordStrength: Password1 → válido', () => {
  assert.equal(validatePasswordStrength('Password1').valid, true);
});
