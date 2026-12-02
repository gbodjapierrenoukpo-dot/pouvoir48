import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { scoreQuiz, rankCloseness, correctness } from '../js/engine/scoring.js';

const law1 = JSON.parse(readFileSync(new URL('../content/laws/law-01.json', import.meta.url)));
const AX = law1.axes.map((a) => a.id);
const items = law1.diagnostic.items;

function bestAnswers() {
  return {
    'd01-1': { optionId: 'b' },
    'd01-2': { optionId: 'b' },
    'd01-3': { path: [{ node: 'n1', optionId: 'b' }, { node: 'n2b', optionId: 'a' }] },
    'd01-4': { optionId: 'a' },
    'd01-5': { order: ['a', 'b', 'c', 'd'] },
    'd01-6': { optionId: 'b' },
    'd01-7': { optionId: 'a' },
  };
}

test('meilleures réponses → 100 sur tous les axes', () => {
  const s = scoreQuiz(items, bestAnswers(), AX);
  for (const ax of AX) assert.equal(s[ax], 100, ax);
});

test('pires réponses → 0 sur tous les axes', () => {
  const s = scoreQuiz(items, {
    'd01-1': { optionId: 'a' },
    'd01-2': { optionId: 'a' },
    'd01-3': { path: [{ node: 'n1', optionId: 'a' }, { node: 'n2a', optionId: 'a' }] },
    'd01-4': { optionId: 'b' },
    'd01-5': { order: ['d', 'c', 'b', 'a'] },
    'd01-6': { optionId: 'a' },
    'd01-7': { optionId: 'b' },
  }, AX);
  for (const ax of AX) assert.equal(s[ax], 0, ax);
});

test('les scores restent dans 0..100 pour des réponses mêlées', () => {
  const a = bestAnswers();
  a['d01-1'] = { optionId: 'c' };
  a['d01-2'] = { optionId: null }; // temps écoulé
  a['d01-5'] = { order: ['b', 'a', 'd', 'c'] };
  const s = scoreQuiz(items, a, AX);
  for (const ax of AX) assert.ok(s[ax] >= 0 && s[ax] <= 100, `${ax}=${s[ax]}`);
  assert.ok(s.HIE < 100);
});

test('branche : seules les questions rencontrées comptent dans les bornes', () => {
  const only = items.filter((i) => i.id === 'd01-3');
  const short = scoreQuiz(only, { 'd01-3': { path: [{ node: 'n1', optionId: 'c' }] } }, AX);
  // Option c au nœud 1 : HIE -1 sur une plage [-2, 2] → 25.
  assert.equal(short.HIE, 25);
  assert.equal(short.DEF, null, "axe non mesuré dans cette branche");
});

test('chemin incohérent refusé', () => {
  assert.throws(() => scoreQuiz(items, { 'd01-3': { path: [{ node: 'n2a', optionId: 'a' }] } }, AX), /chemin/);
});

test('temps écoulé : applique les poids de timeout', () => {
  const only = items.filter((i) => i.id === 'd01-2');
  const s = scoreQuiz(only, { 'd01-2': { optionId: null } }, AX);
  const sBest = scoreQuiz(only, { 'd01-2': { optionId: 'b' } }, AX);
  assert.ok(s.MAI < sBest.MAI);
});

test('proximité de classement', () => {
  assert.equal(rankCloseness(['a', 'b', 'c'], ['a', 'b', 'c']), 1);
  assert.equal(rankCloseness(['c', 'b', 'a'], ['a', 'b', 'c']), 0);
  assert.equal(rankCloseness(['b', 'a', 'c'], ['a', 'b', 'c']), 0.5);
  assert.throws(() => rankCloseness(['a', 'b'], ['a', 'b', 'c']));
});

test('correctness pour micro-quiz', () => {
  const r = law1.review.items;
  assert.equal(correctness(r, { 'r01-1': { optionId: 'a' }, 'r01-2': { optionId: 'a' }, 'r01-3': { order: ['a', 'b', 'c'] } }), 100);
  assert.ok(correctness(r, { 'r01-1': { optionId: 'b' } }) === 0);
});
