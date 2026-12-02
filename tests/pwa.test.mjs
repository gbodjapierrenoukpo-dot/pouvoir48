// Le service worker doit précacher tous les fichiers de l'appli (sinon : trou hors ligne).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const sw = readFileSync(join(root, 'sw.js'), 'utf8');
const listed = new Set([...sw.matchAll(/'([^']+\.(?:js|json|css|html|svg|png|webmanifest))'/g)].map((m) => m[1]));
// Les fichiers de loi sont précachés via content/index.json (voir sw.js).
const index = JSON.parse(readFileSync(join(root, 'content/index.json'), 'utf8'));
for (const l of index.laws) if (l.file) listed.add(`content/${l.file}`);

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [relative(root, p).split(sep).join('/')];
  });
}

test('tous les fichiers de js/, css/, content/ et assets/icons/ sont précachés', () => {
  const files = ['js', 'css', 'content', 'assets/icons'].flatMap((d) => walk(join(root, d)));
  const missing = files.filter((f) => !listed.has(f));
  assert.deepEqual(missing, []);
});

test('chaque fichier précaché existe', () => {
  for (const f of listed) assert.ok(existsSync(join(root, f)), f);
});

test('le PDF du livre ne fait jamais partie du cache', () => {
  assert.ok(![...listed].some((f) => f.toLowerCase().endsWith('.pdf')));
});
