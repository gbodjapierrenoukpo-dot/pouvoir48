import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createProgress, startLaw, completeDiagnostic, addJournal, tick, completeBilan, HOUR } from '../js/engine/cycle.js';
import {
  nextReview, reviewsDue, nextUpcoming, completeReview, reviewItems, reviewSummary,
  dropFutureAttempts, DAY, PASS_SCORE,
} from '../js/engine/review.js';

const ORDER = ['law-01', 'law-03'];
const T0 = new Date(2026, 11, 1, 8, 0).getTime();
const law = (n) => JSON.parse(readFileSync(new URL(`../content/laws/law-${String(n).padStart(2, '0')}.json`, import.meta.url)));

function finished(t = T0) {
  const p = createProgress(t);
  startLaw(p, 'law-01', 48, t, ORDER);
  completeDiagnostic(p, 'law-01', { answers: {}, scores: { HIE: 40 }, plan: ['a', 'b', 'c'] }, t + HOUR);
  addJournal(p, 'law-01', { tried: 'x' }, t + 12 * HOUR);
  addJournal(p, 'law-01', { tried: 'y' }, t + 36 * HOUR);
  tick(p, t + 48 * HOUR, null, undefined, ORDER);
  completeBilan(p, 'law-01', { answers: {}, scores: { HIE: 70 }, self: {}, synthesis: {} }, t + 48 * HOUR);
  return { p, bilanAt: t + 48 * HOUR };
}

test('pas de révision avant le bilan', () => {
  const p = createProgress(T0);
  startLaw(p, 'law-01', 48, T0, ORDER);
  assert.equal(nextReview(p.laws['law-01']), null);
  assert.deepEqual(reviewsDue(p, ORDER, T0 + 60 * DAY), []);
});

test('J+7 due 7 jours après le bilan, pas avant', () => {
  const { p, bilanAt } = finished();
  assert.deepEqual(nextReview(p.laws['law-01']), { stage: 7, dueAt: bilanAt + 7 * DAY });
  assert.equal(reviewsDue(p, ORDER, bilanAt + 7 * DAY - 1).length, 0);
  assert.equal(reviewsDue(p, ORDER, bilanAt + 7 * DAY).length, 1);
  assert.equal(nextUpcoming(p, ORDER, bilanAt).dueAt, bilanAt + 7 * DAY);
  assert.throws(() => completeReview(p, 'law-01', 7, { answers: {}, score: 90 }, bilanAt + DAY), /pas encore due/);
});

test('réussite J+7 puis J+30 ; fin du cycle', () => {
  const { p, bilanAt } = finished();
  const r1 = completeReview(p, 'law-01', 7, { answers: {}, score: 80 }, bilanAt + 7 * DAY);
  assert.equal(r1.passed, true);
  assert.deepEqual(r1.next, { stage: 30, dueAt: bilanAt + 30 * DAY });
  assert.throws(() => completeReview(p, 'law-01', 7, { answers: {}, score: 80 }, bilanAt + 8 * DAY), /non attendue/);
  completeReview(p, 'law-01', 30, { answers: {}, score: PASS_SCORE }, bilanAt + 31 * DAY);
  assert.equal(nextReview(p.laws['law-01']), null);
  const s = reviewSummary(p.laws['law-01']);
  assert.deepEqual(s.map((x) => [x.stage, x.attempts, x.best]), [[7, 1, 80], [30, 1, 60]]);
});

test('échec : nouvelle tentative 3 jours plus tard ; J+30 bloquée tant que J+7 échoue', () => {
  const { p, bilanAt } = finished();
  const at = bilanAt + 10 * DAY;
  const r = completeReview(p, 'law-01', 7, { answers: {}, score: 40 }, at);
  assert.equal(r.passed, false);
  assert.deepEqual(r.next, { stage: 7, dueAt: at + 3 * DAY });
  assert.equal(reviewsDue(p, ORDER, bilanAt + 40 * DAY)[0].stage, 7);
});

test('un retour d\'horloge annule les essais datés dans le futur', () => {
  const { p, bilanAt } = finished();
  completeReview(p, 'law-01', 7, { answers: {}, score: 90 }, bilanAt + 7 * DAY);
  p.exams.push({ at: bilanAt + 8 * DAY, score: 50 });
  const dropped = dropFutureAttempts(p, bilanAt + DAY);
  assert.equal(dropped, 2);
  assert.equal(nextReview(p.laws['law-01']).stage, 7);
  assert.equal(p.exams.length, 0);
});

test('items de révision : 3 à J+7, 5 à J+30 (avec repérage et classement du bilan)', () => {
  const l = law(29);
  assert.equal(reviewItems(l, 7).length, 3);
  const r30 = reviewItems(l, 30);
  assert.equal(r30.length, 5);
  assert.ok(r30.some((x) => x.id.startsWith('b') && x.type === 'spot'));
  assert.ok(r30.some((x) => x.id.startsWith('b') && x.type === 'rank'));
});
