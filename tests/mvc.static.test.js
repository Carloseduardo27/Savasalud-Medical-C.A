/**
 * @file /tests/mvc.static.test.js
 * @description Test estático MVC (adelantado de Fase 10.2). Verifica las
 * reglas de separación de capas sin levantar servidor ni BD:
 *  1) Controllers backend NO contienen SQL (excepto health.controller.js)
 *  2) Views backend NO contienen fetch(
 *  3) Models backend NO contienen document. / window. / req. / res.
 *  4) src/ NO contiene "function" tradicional (solo arrows/métodos)
 *  5) Views frontend NO contienen fetch(
 *  6) Models frontend NO contienen document. ni window.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

const listFiles = async (dir, exts) => {
  const out = [];
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue;
      out.push(...(await listFiles(full, exts)));
    } else if (exts.some((e) => entry.name.endsWith(e))) {
      out.push(full);
    }
  }
  return out;
};

const read = (f) => fs.readFile(f, 'utf8');

// ==== 1) Controllers backend no contienen SQL ====

test('MVC: controllers backend no contienen SQL (excepto health.controller.js)', async () => {
  const controllers = await listFiles(path.join(repoRoot, 'src/controllers'), [
    '.js',
  ]);
  const SQL_PATTERN =
    /\b(SELECT\s+.+\s+FROM|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM)\b/i;

  for (const file of controllers) {
    const rel = path.relative(repoRoot, file);
    if (rel.endsWith('health.controller.js')) continue;
    const content = await read(file);
    assert.ok(
      !SQL_PATTERN.test(content),
      `SQL detectado en ${rel}. Los controllers solo orquestan HTTP; el SQL va en models/repositories.`,
    );
  }
});

// ==== 2) Views backend no contienen fetch( ====

test('MVC: views backend no contienen fetch(', async () => {
  const views = await listFiles(path.join(repoRoot, 'src/views'), ['.js']);
  for (const file of views) {
    const rel = path.relative(repoRoot, file);
    const content = await read(file);
    assert.ok(
      !content.includes('fetch('),
      `fetch( detectado en ${rel}. Las views solo renderizan; el fetch va en models/core.`,
    );
  }
});

// ==== 3) Models backend no contienen document./window./req./res. ====

test('MVC: models backend no contienen document. / window. / req. / res.', async () => {
  const models = await listFiles(path.join(repoRoot, 'src/models'), ['.js']);
  const FORBIDDEN = [/\bdocument\./, /\bwindow\./, /\breq\./, /\bres\./];

  for (const file of models) {
    const rel = path.relative(repoRoot, file);
    const content = await read(file);
    for (const re of FORBIDDEN) {
      assert.ok(
        !re.test(content),
        `Acceso DOM/HTTP detectado (${re}) en ${rel}. Los models deben ser puros.`,
      );
    }
  }
});

// ==== 4) src/ no contiene "function" tradicional ====

test('MVC: src/ no contiene "function" tradicional (solo arrows/métodos)', async () => {
  const files = await listFiles(path.join(repoRoot, 'src'), ['.js']);
  const FUNC_PATTERN = /\bfunction\s+[\w$]*\s*\(/;

  for (const file of files) {
    const rel = path.relative(repoRoot, file);
    const content = await read(file);
    assert.ok(
      !FUNC_PATTERN.test(content),
      `"function" tradicional detectado en ${rel}. Usa arrow functions o métodos.`,
    );
  }
});

// ==== 5) Views frontend no contienen fetch( ====

test('MVC frontend: public/js/views no contienen fetch(', async () => {
  const views = await listFiles(path.join(repoRoot, 'public/js/views'), [
    '.js',
  ]);
  for (const file of views) {
    const rel = path.relative(repoRoot, file);
    const content = await read(file);
    assert.ok(
      !content.includes('fetch('),
      `fetch( detectado en ${rel}. Las views del frontend solo renderizan; usan controller→model→api.`,
    );
  }
});

// ==== 6) Models frontend no contienen document. ni window. ====

test('MVC frontend: public/js/models no contienen document. ni window.', async () => {
  const models = await listFiles(path.join(repoRoot, 'public/js/models'), [
    '.js',
  ]);
  for (const file of models) {
    const rel = path.relative(repoRoot, file);
    const content = await read(file);
    assert.ok(
      !/\bdocument\./.test(content) && !/\bwindow\./.test(content),
      `Acceso DOM detectado en ${rel}. Los models del frontend deben ser puros (solo api.js).`,
    );
  }
});
