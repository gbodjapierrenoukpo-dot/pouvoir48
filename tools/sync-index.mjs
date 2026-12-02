#!/usr/bin/env node
// Met à jour content/index.json : chaque loi dont le fichier existe dans content/laws/ y est référencée.
// Usage : node tools/sync-index.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const p = join(root, 'content/index.json');
const index = JSON.parse(readFileSync(p, 'utf8'));
let n = 0;
for (const l of index.laws) {
  const file = `laws/${l.id}.json`;
  const has = existsSync(join(root, 'content', file));
  l.file = has ? file : null;
  if (has) n++;
}
const body = index.laws.map((l) => `    ${JSON.stringify(l)}`).join(',\n');
writeFileSync(p, `{\n  "note": ${JSON.stringify(index.note)},\n  "laws": [\n${body}\n  ]\n}\n`);
console.log(`${n} lois référencées sur ${index.laws.length}`);
