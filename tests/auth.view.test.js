/**
 * @file /tests/auth.view.test.js
 * @description Tests unitarios de la vista JSON de auth (sin DB).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import authView from '../src/views/json/auth.view.js';

test('loginOk devuelve solo campos públicos (nunca password_hash)', () => {
  const out = authView.loginOk({
    id: 7,
    email: 'a@b.c',
    nombre: 'Ana',
    rol: 'admin',
    password_hash: 'SECRETO',
  });
  assert.deepEqual(out, {
    user: { id: 7, email: 'a@b.c', nombre: 'Ana', rol: 'admin' },
  });
  assert.equal(out.user.password_hash, undefined);
});

test('meOk devuelve forma esperada', () => {
  const out = authView.meOk({
    id: 1,
    email: 'x@y.z',
    nombre: 'X',
    rol: 'admin',
  });
  assert.deepEqual(out, {
    user: { id: 1, email: 'x@y.z', nombre: 'X', rol: 'admin' },
  });
});

test('message envuelve el texto', () => {
  assert.deepEqual(authView.message('hola'), { message: 'hola' });
});
