/**
 * @file /tests/purchaseMetadata.validators.test.js
 * @description Tests unitarios de validación y normalización de metadata.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeMetaKey,
  validateMetadata,
  normalizeMetadata,
} from '../src/models/validators/purchaseMetadata.validator.js';

test('normalizeMetaKey: espacios → _ y lowercase', () => {
  assert.equal(normalizeMetaKey('Guía de Despacho'), 'guia_de_despacho');
});

test('normalizeMetaKey: quita diacríticos', () => {
  assert.equal(normalizeMetaKey('número_factura'), 'numero_factura');
});

test('normalizeMetaKey: quita chars especiales', () => {
  assert.equal(normalizeMetaKey('a!@#$b'), 'ab');
});

test('normalizeMetaKey: trunca a 80 chars', () => {
  const long = 'a'.repeat(200);
  assert.equal(normalizeMetaKey(long).length, 80);
});

test('validateMetadata: undefined → OK', () => {
  assert.equal(validateMetadata(undefined).valid, true);
});

test('validateMetadata: no array → error', () => {
  const r = validateMetadata('not-array');
  assert.equal(r.valid, false);
});

test('validateMetadata: entry sin key → error', () => {
  const r = validateMetadata([{ value: 'x' }]);
  assert.equal(r.valid, false);
});

test('validateMetadata: entry sin value → error', () => {
  const r = validateMetadata([{ key: 'x' }]);
  assert.equal(r.valid, false);
});

test('validateMetadata: key queda vacía tras normalizar → error', () => {
  const r = validateMetadata([{ key: '!!!', value: 'x' }]);
  assert.equal(r.valid, false);
});

test('validateMetadata: keys duplicadas (mismo caso) → error', () => {
  const r = validateMetadata([
    { key: 'guia_despacho', value: 'A' },
    { key: 'guia_despacho', value: 'B' },
  ]);
  assert.equal(r.valid, false);
});

test('validateMetadata: keys duplicadas tras normalizar → error', () => {
  const r = validateMetadata([
    { key: 'Tasa BCV', value: '36.5' },
    { key: 'tasa_bcv', value: '36.6' },
  ]);
  assert.equal(r.valid, false);
});

test('validateMetadata: metadata válida → OK', () => {
  const r = validateMetadata([
    { key: 'guia_despacho', value: 'G-998877' },
    { key: 'notas_transporte', value: 'Camión rojo' },
  ]);
  assert.equal(r.valid, true);
});

test('normalizeMetadata: normaliza claves', () => {
  const result = normalizeMetadata([
    { key: 'Guía de Despacho', value: 'G-998877' },
    { key: 'TASA BCV', value: '36.50' },
  ]);
  assert.deepEqual(result, [
    { key: 'guia_de_despacho', value: 'G-998877' },
    { key: 'tasa_bcv', value: '36.50' },
  ]);
});

test('normalizeMetadata: filtra entries inválidos', () => {
  const result = normalizeMetadata([
    { key: '', value: 'x' },
    { key: 'valid', value: '' },
    { key: 'ok', value: 'yes' },
    null,
  ]);
  assert.deepEqual(result, [{ key: 'ok', value: 'yes' }]);
});
