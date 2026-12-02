import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createProgress, startLaw, completeDiagnostic, addJournal, tick, completeBilan, markImpossible, HOUR } from '../js/engine/cycle.js';
import { buildReport } from '../js/export/report.js';

const json = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url)));
const index = json('content/index.json');
const axes = json('content/axes.json');
const ui = json('content/ui.json');
const law1 = json('content/laws/law-01.json');
const ORDER = index.laws.map((l) => l.id);
const T0 = new Date(2026, 11, 1, 8, 0).getTime();

function sample() {
  const p = createProgress(T0);
  const plan = law1.actions.slice(0, 3).map((a) => a.id);
  startLaw(p, 'law-01', 48, T0, ORDER);
  completeDiagnostic(p, 'law-01', { answers: {}, scores: { HIE: 40, DIS: 50 }, plan }, T0 + HOUR);
  markImpossible(p, 'law-01', plan[0], 'schedule', law1.actions[3].id, T0 + 2 * HOUR);
  addJournal(p, 'law-01', { tried: 'Я наблюдал', happened: 'ok', redo: 'oui' }, T0 + 12 * HOUR);
  addJournal(p, 'law-01', { tried: 'deux' }, T0 + 36 * HOUR);
  tick(p, T0 + 48 * HOUR, null, undefined, ORDER);
  completeBilan(p, 'law-01', { answers: {}, scores: { HIE: 70, DIS: 55 }, self: { s1: 4 }, synthesis: { retained: 'r', command: 'c', vulnerability: 'v' } }, T0 + 48 * HOUR);
  p.exams.push({ at: T0 + 50 * HOUR, size: 10, answered: 9, score: 72, perLaw: { 'law-01': 72 } });
  return p;
}

test('carnet : une entrée par loi commencée, libellés FR et RU, données de l\'élève intactes', () => {
  const rep = buildReport({ progress: sample(), index, axes, laws: { 'law-01': law1 }, ui, order: ORDER, now: T0 + 60 * HOUR });
  assert.equal(rep.kind, 'report');
  assert.equal(rep.laws.length, 1);
  const e = rep.laws[0];
  assert.equal(e.number, 1);
  assert.ok(e.title.fr && e.title.ru && e.title.en);
  assert.equal(e.phase, 'done');
  assert.equal(e.plan.length, 3);
  for (const a of e.plan) assert.ok(a.title.fr && a.title.ru);
  assert.equal(e.replaced.length, 1);
  assert.deepEqual(e.replaced[0].reason, { fr: ui['reason.schedule'].fr, ru: ui['reason.schedule'].ru });
  assert.equal(e.journal[0].tried, 'Я наблюдал');
  assert.equal(e.journalDays, 2);
  const hie = e.bilan.progression.find((g) => g.id === 'HIE');
  assert.deepEqual([hie.before, hie.after, hie.delta], [40, 70, 30]);
  assert.ok(hie.label.fr && hie.label.ru);
  assert.equal(e.bilan.self.find((s) => s.value === 4).prompt.ru.length > 0, true);
  assert.equal(e.nextReview.stage, 7);
  assert.equal(rep.exams[0].perLaw[0].number, 1);
  assert.ok(rep.profile.every((x) => x.label.fr && x.label.ru));
});

test('carnet vide sans loi commencée ; le JSON se relit', () => {
  const rep = buildReport({ progress: createProgress(T0), index, axes, laws: {}, ui, order: ORDER, now: T0 });
  assert.deepEqual(rep.laws, []);
  assert.deepEqual(JSON.parse(JSON.stringify(rep)), rep);
});
