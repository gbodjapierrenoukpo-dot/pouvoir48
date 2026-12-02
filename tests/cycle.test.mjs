import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createProgress, tick, startLaw, lawPhase, completeDiagnostic, addJournal, completeBilan,
  canOpenBilan, isCompleted, markImpossible, setActionDone, streak, HOUR,
} from '../js/engine/cycle.js';

const ORDER = ['law-01', 'law-03', 'law-04'];
const T0 = new Date(2026, 11, 1, 8, 0).getTime(); // 1er décembre, 8 h locale
const diag = { answers: {}, scores: { HIE: 40 }, plan: ['x1', 'x2', 'x3'] };
const bil = { answers: {}, scores: { HIE: 70 }, self: {}, synthesis: { retained: 'a', command: 'b', vulnerability: 'c' } };

function runLaw(p, id, t, hours = 48) {
  startLaw(p, id, hours, t, ORDER);
  completeDiagnostic(p, id, diag, t + 0.1 * HOUR);
  addJournal(p, id, { tried: 'x' }, t + 12 * HOUR);
  tick(p, t + 30 * HOUR, null, undefined, ORDER);
  addJournal(p, id, { tried: 'y' }, t + 36 * HOUR);
  tick(p, t + hours * HOUR, null, undefined, ORDER);
  completeBilan(p, id, bil, t + hours * HOUR);
}

test('seule la première loi est disponible au départ', () => {
  const p = createProgress(T0);
  assert.equal(lawPhase(p, 'law-01', ORDER), 'available');
  assert.equal(lawPhase(p, 'law-03', ORDER), 'locked');
  assert.throws(() => startLaw(p, 'law-03', 48, T0, ORDER));
});

test('rythme inférieur à 48 h refusé', () => {
  const p = createProgress(T0);
  assert.throws(() => startLaw(p, 'law-01', 24, T0, ORDER), /rythme/);
  assert.throws(() => startLaw(p, 'law-01', 47, T0, ORDER), /rythme/);
});

test('phases successives et déblocage après 48 h + bilan + 2 journaux', () => {
  const p = createProgress(T0);
  startLaw(p, 'law-01', 48, T0, ORDER);
  assert.equal(lawPhase(p, 'law-01', ORDER), 'diagnostic');
  completeDiagnostic(p, 'law-01', diag, T0 + 0.1 * HOUR);
  assert.equal(lawPhase(p, 'law-01', ORDER), 'practice');
  addJournal(p, 'law-01', { tried: 'a' }, T0 + 13 * HOUR);
  tick(p, T0 + 39 * HOUR, null, undefined, ORDER);
  assert.equal(canOpenBilan(p.laws['law-01']), false, 'bilan fermé avant H+40');
  tick(p, T0 + 40 * HOUR, null, undefined, ORDER);
  assert.equal(canOpenBilan(p.laws['law-01']), true, 'bilan ouvert à H+40');
  completeBilan(p, 'law-01', bil, T0 + 40 * HOUR);
  assert.equal(lawPhase(p, 'law-01', ORDER), 'waiting', '40 h et un seul journal');
  assert.equal(lawPhase(p, 'law-03', ORDER), 'locked');
  addJournal(p, 'law-01', { redo: 'b' }, T0 + 41 * HOUR); // jour suivant (2 déc., 1 h)
  tick(p, T0 + 48 * HOUR, null, undefined, ORDER);
  assert.equal(lawPhase(p, 'law-01', ORDER), 'done');
  assert.equal(lawPhase(p, 'law-03', ORDER), 'available');
});

test('deux journaux le même jour ne comptent que pour une date', () => {
  const p = createProgress(T0);
  startLaw(p, 'law-01', 48, T0, ORDER);
  completeDiagnostic(p, 'law-01', diag, T0);
  addJournal(p, 'law-01', { tried: 'a' }, T0 + 1 * HOUR);
  addJournal(p, 'law-01', { tried: 'b' }, T0 + 2 * HOUR);
  tick(p, T0 + 48 * HOUR, null, undefined, ORDER);
  completeBilan(p, 'law-01', bil, T0 + 48 * HOUR);
  assert.equal(p.laws['law-01'].journal.length, 1);
  assert.equal(isCompleted(p.laws['law-01']), false);
});

test('rythme de 72 h : pas de déblocage à 48 h', () => {
  const p = createProgress(T0);
  startLaw(p, 'law-01', 72, T0, ORDER);
  completeDiagnostic(p, 'law-01', diag, T0);
  addJournal(p, 'law-01', { tried: 'a' }, T0 + 2 * HOUR);
  addJournal(p, 'law-01', { tried: 'b' }, T0 + 26 * HOUR);
  tick(p, T0 + 48 * HOUR, null, undefined, ORDER);
  assert.equal(canOpenBilan(p.laws['law-01']), false);
  tick(p, T0 + 64 * HOUR, null, undefined, ORDER);
  completeBilan(p, 'law-01', bil, T0 + 64 * HOUR);
  assert.equal(lawPhase(p, 'law-01', ORDER), 'waiting');
  tick(p, T0 + 72 * HOUR, null, undefined, ORDER);
  assert.equal(lawPhase(p, 'law-01', ORDER), 'done');
});

test("avancer l'horloge débloque à tort, mais le retour à l'heure réelle annule", () => {
  const p = createProgress(T0);
  startLaw(p, 'law-01', 48, T0, ORDER);
  completeDiagnostic(p, 'law-01', diag, T0);
  addJournal(p, 'law-01', { tried: 'a' }, T0 + HOUR);
  // L'élève ferme l'appli et avance l'horloge de 3 jours.
  const fake = T0 + 72 * HOUR;
  tick(p, fake, null, undefined, ORDER);
  addJournal(p, 'law-01', { tried: 'b' }, fake);
  completeBilan(p, 'law-01', bil, fake);
  assert.equal(lawPhase(p, 'law-01', ORDER), 'done');
  startLaw(p, 'law-03', 48, fake, ORDER);
  tick(p, fake + 2 * HOUR, null, undefined, ORDER);
  // Le téléphone se resynchronise : il est en réalité T0 + 3 h.
  const ev = tick(p, T0 + 3 * HOUR, null, undefined, ORDER);
  assert.equal(ev.type, 'rollback');
  assert.equal(lawPhase(p, 'law-01', ORDER), 'waiting', 'loi 1 de nouveau incomplète');
  assert.equal(lawPhase(p, 'law-03', ORDER), 'locked', 'loi 3 re-verrouillée');
  assert.equal(p.activeLaw, 'law-01');
  assert.ok(p.laws['law-03'].startedAt != null, 'les données de la loi 3 sont conservées');
  assert.ok(p.laws['law-01'].elapsedMs <= 3 * HOUR + 1);
});

test("reculer l'horloge ne donne jamais de temps", () => {
  const p = createProgress(T0);
  startLaw(p, 'law-01', 48, T0, ORDER);
  tick(p, T0 + 10 * HOUR, null, undefined, ORDER);
  tick(p, T0 + 1 * HOUR, null, undefined, ORDER);
  tick(p, T0 + 5 * HOUR, null, undefined, ORDER);
  assert.ok(p.laws['law-01'].elapsedMs <= 5 * HOUR);
});

test('enchaînement de trois lois', () => {
  const p = createProgress(T0);
  runLaw(p, 'law-01', T0);
  runLaw(p, 'law-03', T0 + 49 * HOUR);
  assert.equal(lawPhase(p, 'law-03', ORDER), 'done');
  assert.equal(lawPhase(p, 'law-04', ORDER), 'available');
});

test('action impossible : remplacée et tracée', () => {
  const p = createProgress(T0);
  startLaw(p, 'law-01', 48, T0, ORDER);
  completeDiagnostic(p, 'law-01', diag, T0);
  markImpossible(p, 'law-01', 'x2', 'regulation', 'x9', T0 + HOUR);
  const r = p.laws['law-01'];
  assert.deepEqual(r.plan.actions.map((a) => a.id), ['x1', 'x9', 'x3']);
  assert.equal(r.plan.replaced[0].flagged, true);
  setActionDone(p, 'law-01', 'x9', true, T0 + 2 * HOUR);
  assert.equal(r.plan.actions[1].done, true);
  assert.throws(() => markImpossible(p, 'law-01', 'x1', 'flemme', null, T0));
});

test('série de jours', () => {
  const p = createProgress(T0);
  p.activity = ['2026-11-29', '2026-11-30', '2026-12-01'];
  assert.equal(streak(p, T0), 3);
  assert.equal(streak(p, T0 + 24 * HOUR), 3, 'hier compte encore');
  assert.equal(streak(p, T0 + 48 * HOUR), 0);
});
