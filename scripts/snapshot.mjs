// scripts/snapshot.mjs
// Genera un snapshot del proyecto en un solo archivo .md.
// Uso:    npm run snapshot
//         npm run snapshot -- --label fase-1.1
// Salida: <repo>/../SNAPSHOT.md  (o SNAPSHOT-<label>.md)

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
let label = '';
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--label' && args[i + 1]) label = args[i + 1];
}

const outName = label ? `SNAPSHOT-${label}.md` : 'SNAPSHOT.md';
const outFile = path.join(path.resolve(repoRoot, '..'), outName);

// Tamano maximo por archivo individual (100 KB). Si un archivo supera esto,
// se omite su contenido con un aviso en lugar de truncar todo el snapshot.
const MAX_BYTES = 100 * 1024;

const excludeDirs = new Set([
  'node_modules',
  '.git',
  'logs',
  'uploads',
  'dist',
  'build',
  'coverage',
  '.vscode',
  '.idea',
  '.next',
  '.cache',
  'aistudio',
]);
const excludeFiles = new Set([
  '.env',
  '.DS_Store',
  'Thumbs.db',
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'bun.lock', // lockfile de Bun (no relevante para el proyecto)
]);
const excludeExts = new Set([
  '.log',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.ico',
  '.svg',
  '.woff',
  '.woff2',
  '.ttf',
  '.otf',
  '.eot',
  '.pdf',
  '.zip',
  '.tar',
  '.gz',
  '.7z',
  '.rar',
  '.mp4',
  '.mp3',
  '.wav',
  '.exe',
  '.dll',
  '.so',
  '.dylib',
]);

const shouldSkip = (name, isDir) => {
  if (isDir && excludeDirs.has(name)) return true;
  if (!isDir) {
    if (excludeFiles.has(name)) return true;
    if (name.startsWith('SNAPSHOT')) return true;
    if (excludeExts.has(path.extname(name).toLowerCase())) return true;
  }
  return false;
};

const walk = (dir) => {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (shouldSkip(entry.name, entry.isDirectory())) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
};

const safeExec = (cmd) => {
  try {
    return execSync(cmd, {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  } catch (e) {
    if (e.stdout) return e.stdout.toString().trim() || '(sin salida)';
    return '(no disponible)';
  }
};

const langFor = (file) => {
  const ext = path.extname(file).toLowerCase();
  return (
    {
      '.js': 'js',
      '.mjs': 'js',
      '.cjs': 'js',
      '.json': 'json',
      '.sql': 'sql',
      '.md': 'md',
      '.markdown': 'md',
      '.html': 'html',
      '.htm': 'html',
      '.css': 'css',
      '.scss': 'scss',
      '.txt': 'txt',
      '.yml': 'yaml',
      '.yaml': 'yaml',
      '.ps1': 'powershell',
      '.sh': 'bash',
      '.bat': 'bat',
      '.cmd': 'bat',
      '.xml': 'xml',
      '.csv': 'csv',
      '.tsv': 'tsv',
    }[ext] || 'text'
  );
};

const files = walk(repoRoot).sort();
const gitStatus = safeExec('git status --porcelain');
const isDirty =
  gitStatus && gitStatus !== '(no disponible)' && gitStatus.length > 0
    ? 'si'
    : 'no';

const lines = [];
lines.push('# SNAPSHOT DEL PROYECTO');
lines.push('');
lines.push(`- **Fecha:** ${new Date().toISOString()}`);
lines.push(`- **Label:** ${label || '(sin label)'}`);
lines.push(`- **Node:** ${process.version}`);
lines.push(`- **Archivos incluidos:** ${files.length}`);
lines.push(`- **Git commit:** ${safeExec('git rev-parse --short HEAD')}`);
lines.push(`- **Git branch:** ${safeExec('git rev-parse --abbrev-ref HEAD')}`);
lines.push(`- **Git dirty:** ${isDirty}`);
lines.push('');
lines.push('## Dependencias instaladas');
lines.push('');
lines.push('```');
lines.push(safeExec('npm ls --depth=0'));
lines.push('```');
lines.push('');
lines.push('---');
lines.push('');

let omitted = 0;

for (const f of files) {
  const rel = path.relative(repoRoot, f).split(path.sep).join('/');

  let content;
  try {
    const stats = fs.statSync(f);
    if (stats.size > MAX_BYTES) {
      content = `(archivo omitido por tamano: ${stats.size} bytes - supera el limite de ${MAX_BYTES})`;
      omitted++;
    } else {
      content = fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '');
    }
  } catch (e) {
    content = `(no se pudo leer: ${e.message})`;
  }

  let fence = '```';
  while (content.includes(fence)) fence += '`';
  lines.push(`## ARCHIVO: ${rel}`);
  lines.push('');
  lines.push(`${fence}${langFor(f)}`);
  lines.push(content);
  lines.push(fence);
  lines.push('');
}

fs.writeFileSync(outFile, lines.join('\n'), 'utf8');
const stats = fs.statSync(outFile);
console.log('');
console.log('Snapshot generado correctamente');
console.log('  Archivo  : ' + outFile);
console.log('  Incluye  : ' + files.length + ' archivos');
console.log(
  '  Omitidos : ' + omitted + ' (superaron ' + MAX_BYTES / 1024 + ' KB)',
);
console.log('  Tamano   : ' + (stats.size / 1024).toFixed(1) + ' KB');
console.log('');
console.log('Siguiente paso: adjunta ese archivo en el chat.');
