#!/usr/bin/env node
// Valide tout le contenu : complétude FR/RU, écart de longueur > 40 %, structure des lois.
// Usage : node tools/validate-content.mjs   (code de sortie 1 en cas d'erreur)

import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateLaw, validateDict } from '../js/engine/validate.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));

export function validateAll() {
  const results = [];
  for (const f of ['content/ui.json', 'content/axes.json']) results.push({ file: f, ...validateDict(read(f), f) });

  const index = read('content/index.json');
  const idx = { file: 'content/index.json', errors: [], warnings: [] };
  if (!Array.isArray(index.laws) || index.laws.length !== 48) idx.errors.push('index.laws : 48 lois attendues');
  const files = new Set(readdirSync(join(root, 'content/laws')).filter((f) => f.endsWith('.json')));
  index.laws.forEach((l, i) => {
    if (l.number !== i + 1) idx.errors.push(`index.laws[${i}].number : ${i + 1} attendu`);
    if (!l.title || !l.title.fr || !l.title.ru || !l.title.en) idx.errors.push(`index.laws[${i}].title : fr, ru et en requis`);
    if (l.file && !files.has(l.file.replace('laws/', ''))) idx.errors.push(`index.laws[${i}].file : fichier absent (${l.file})`);
  });
  const r = validateDict(index.laws.map((l) => ({ fr: l.title.fr, ru: l.title.ru })), 'index.titles');
  idx.errors.push(...r.errors);
  results.push(idx);

  for (const f of [...files].sort()) {
    const law = read(`content/laws/${f}`);
    results.push({ file: `content/laws/${f}`, ...validateLaw(law, law.id || f) });
  }
  return results;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const results = validateAll();
  let errors = 0; let warnings = 0;
  for (const r of results) {
    errors += r.errors.length; warnings += r.warnings.length;
    const status = r.errors.length ? 'ERREUR' : r.warnings.length ? 'alerte' : 'ok';
    console.log(`${status.padEnd(7)} ${r.file}`);
    r.errors.forEach((e) => console.log(`   ✗ ${e}`));
    r.warnings.forEach((w) => console.log(`   ! ${w}`));
  }
  console.log(`\n${results.length} fichiers · ${errors} erreur(s) · ${warnings} alerte(s)`);
  process.exit(errors ? 1 : 0);
}
