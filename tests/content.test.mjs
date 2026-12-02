import test from 'node:test';
import assert from 'node:assert/strict';
import { validateAll } from '../tools/validate-content.mjs';
import { checkBilingual } from '../js/engine/validate.js';

test('tout le contenu est complet en FR et en RU, sans alerte de longueur', () => {
  for (const r of validateAll()) {
    assert.deepEqual(r.errors, [], `${r.file}\n${r.errors.join('\n')}`);
    assert.deepEqual(r.warnings, [], `${r.file}\n${r.warnings.join('\n')}`);
  }
});

test('le validateur détecte un champ vide, un texte non traduit et un écart > 40 %', () => {
  const rep = { errors: [], warnings: [] };
  checkBilingual({
    a: { fr: 'Bonjour', ru: '' },
    b: { fr: 'Même texte', ru: 'Même texte' },
    c: { fr: 'Une phrase française assez longue pour compter.', ru: 'Короткая русская фраза.' },
    d: { fr: 'Phrase correcte', ru: 'Hello' },
  }, 'x', rep);
  assert.ok(rep.errors.some((e) => e.includes('x.a.ru')));
  assert.ok(rep.errors.some((e) => e.includes('x.b') && e.includes('identique')));
  assert.ok(rep.errors.some((e) => e.includes('x.d.ru') && e.includes('cyrillique')));
  assert.ok(rep.warnings.some((w) => w.startsWith('x.c')));
});
