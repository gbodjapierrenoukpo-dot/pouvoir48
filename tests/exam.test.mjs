import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createProgress } from '../js/engine/cycle.js';
import {
  examPool, buildExam, startExam, answerExam, gradeExam, finishExam, examExpired,
  findItem, bestAnswer, rng, EXAM_SECONDS_PER_ITEM,
} from '../js/engine/exam.js';

const load = (n) => JSON.parse(readFileSync(new URL(`../content/laws/law-${String(n).padStart(2, '0')}.json`, import.meta.url)));
const LAWS = Object.fromEntries([1, 3, 4].map((n) => { const l = load(n); return [l.id, l]; }));
const lawOf = (id) => LAWS[id];
const T0 = new Date(2026, 11, 1, 8, 0).getTime();

test('générateur reproductible', () => {
  const a = rng(42); const b = rng(42);
  for (let i = 0; i < 5; i++) assert.equal(a(), b());
});

test('tirage : taille respectée, sans doublon, réparti entre les lois, reproductible', () => {
  const pool = examPool(Object.values(LAWS));
  const e1 = buildExam(pool, 10, 7);
  assert.equal(e1.length, 10);
  assert.equal(new Set(e1.map((e) => e.itemId)).size, 10);
  const per = {};
  for (const e of e1) per[e.lawId] = (per[e.lawId] || 0) + 1;
  assert.equal(Object.keys(per).length, 3);
  assert.ok(Math.max(...Object.values(per)) - Math.min(...Object.values(per)) <= 1);
  assert.deepEqual(buildExam(pool, 10, 7), e1);
  assert.notDeepEqual(buildExam(pool, 10, 8), e1);
  for (const e of e1) assert.ok(findItem(LAWS[e.lawId], e.itemId));
});

test('une seule loi terminée : examen limité à ses questions de révision et de bilan', () => {
  const l = LAWS['law-01'];
  const pool = examPool([l]);
  const avail = l.review.items.length + l.bilan.items.length;
  assert.equal(buildExam(pool, 20, 1).length, Math.min(20, avail));
  assert.throws(() => buildExam([], 10, 1), /aucune loi/);
  assert.throws(() => buildExam(pool, 15, 1), /taille/);
});

test('meilleures réponses = 100 ; aucune réponse = 0', () => {
  const entries = buildExam(examPool(Object.values(LAWS)), 20, 3);
  const best = {};
  for (const e of entries) {
    const it = findItem(LAWS[e.lawId], e.itemId);
    if (it.type === 'branching') continue;
    best[it.id] = bestAnswer(it);
  }
  const g = gradeExam(entries.filter((e) => best[e.itemId]), lawOf, best);
  assert.equal(g.score, 100);
  const g0 = gradeExam(entries, lawOf, {});
  assert.equal(g0.score, 0);
  assert.equal(g0.answered, 0);
});

test('déroulé : démarrage, délai global, réponses, clôture et historique', () => {
  const p = createProgress(T0);
  const entries = buildExam(examPool(Object.values(LAWS)), 10, 11);
  const ex = startExam(p, entries, T0);
  assert.equal(ex.deadline, T0 + 10 * EXAM_SECONDS_PER_ITEM * 1000);
  assert.throws(() => startExam(p, entries, T0), /déjà/);
  assert.throws(() => answerExam(p, 'zzz', {}), /hors examen/);
  const first = findItem(LAWS[entries[0].lawId], entries[0].itemId);
  answerExam(p, first.id, bestAnswer(first) || { path: [] });
  assert.equal(examExpired(p, ex.deadline - 1), false);
  assert.equal(examExpired(p, ex.deadline), true);
  const g = gradeExam(entries, lawOf, p.exam.answers);
  assert.equal(g.answered, 1);
  const rec = finishExam(p, g, T0 + 60000);
  assert.equal(p.exam, null);
  assert.equal(p.exams.length, 1);
  assert.equal(rec.size, 10);
});
