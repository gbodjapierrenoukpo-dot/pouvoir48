// Cycle d'une loi : diagnostic → pratique (plan + journal) → bilan → terminé.
// La loi suivante se débloque quand le temps vérifié atteint le rythme choisi,
// que le bilan est validé et que deux journaux ont été tenus à deux dates différentes.

import { createClockState, observe, localDate } from './clock.js';

export const HOUR = 3600 * 1000;
export const RHYTHMS = [48, 72, 168]; // heures ; jamais moins de 48
export const BILAN_OPENS_BEFORE_END_H = 8; // bilan ouvert à H+40 pour un rythme de 48 h
export const MIN_JOURNAL_DATES = 2;
export const PROGRESS_VERSION = 1;

export function createProgress(now) {
  return {
    version: PROGRESS_VERSION,
    createdAt: now,
    settings: { lang: 'fr', rhythmHours: 48 },
    clock: createClockState(now),
    activeLaw: null,
    laws: {},
    activity: [], // dates locales où l'élève a agi (série)
    exams: [], // historique du mode examen (étape 4)
    exam: null, // examen en cours
  };
}

function rec(progress, lawId) {
  if (!progress.laws[lawId]) {
    progress.laws[lawId] = {
      startedAt: null, rhythmHours: null, elapsedMs: 0,
      diagnostic: null, plan: null, journal: [], bilan: null, draft: null,
    };
  }
  return progress.laws[lawId];
}

export function getRecord(progress, lawId) {
  return progress.laws[lawId] || null;
}

export function requiredMs(r) {
  return Math.max(48, r.rhythmHours || 48) * HOUR;
}

export function journalDates(r) {
  return new Set((r.journal || []).map((j) => j.date));
}

export function isCompleted(r) {
  return !!(r && r.startedAt != null && r.bilan && r.bilan.completedAt != null
    && r.elapsedMs >= requiredMs(r) && journalDates(r).size >= MIN_JOURNAL_DATES);
}

/**
 * Phase d'une loi, dérivée des données (jamais stockée).
 * @param {string[]} order  identifiants des lois disponibles, dans l'ordre
 */
export function lawPhase(progress, lawId, order) {
  const idx = order.indexOf(lawId);
  if (idx < 0) return 'unavailable';
  const prevOk = idx === 0 || isCompleted(progress.laws[order[idx - 1]]);
  const r = progress.laws[lawId];
  if (!prevOk) return 'locked';
  if (!r || r.startedAt == null) return 'available';
  if (!r.diagnostic || r.diagnostic.completedAt == null) return 'diagnostic';
  if (!r.bilan || r.bilan.completedAt == null) return 'practice';
  return isCompleted(r) ? 'done' : 'waiting';
}

export function canOpenBilan(r) {
  if (!r || !r.diagnostic || r.diagnostic.completedAt == null) return false;
  return r.elapsedMs >= requiredMs(r) - BILAN_OPENS_BEFORE_END_H * HOUR;
}

export function remainingMs(r) {
  return Math.max(0, requiredMs(r) - r.elapsedMs);
}

export function markActivity(progress, now) {
  const d = localDate(now);
  if (!progress.activity.includes(d)) {
    progress.activity.push(d);
    if (progress.activity.length > 400) progress.activity.shift();
  }
}

/** Série de jours consécutifs d'activité, en comptant aujourd'hui ou hier. */
export function streak(progress, now) {
  const set = new Set(progress.activity);
  let n = 0;
  let t = now;
  if (!set.has(localDate(t))) t -= 24 * HOUR;
  while (set.has(localDate(t))) { n++; t -= 24 * HOUR; }
  return n;
}

/**
 * Battement d'horloge : crédite le temps à la loi active et applique les dettes
 * d'un retour d'horloge (de la loi active vers les précédentes).
 */
export function tick(progress, wallNow, session, perfNow, order) {
  const { creditMs, debtMs, event } = observe(progress.clock, wallNow, session, perfNow);
  const active = progress.activeLaw && progress.laws[progress.activeLaw];
  if (active && creditMs > 0) active.elapsedMs += creditMs;
  if (debtMs > 0) applyDebt(progress, debtMs, order);
  return event;
}

function applyDebt(progress, debtMs, order) {
  let left = debtMs;
  const ids = (order || Object.keys(progress.laws)).slice();
  const startIdx = progress.activeLaw ? ids.indexOf(progress.activeLaw) : ids.length - 1;
  for (let i = startIdx; i >= 0 && left > 0; i--) {
    const r = progress.laws[ids[i]];
    if (!r || r.startedAt == null) continue;
    const take = Math.min(left, r.elapsedMs);
    r.elapsedMs -= take;
    left -= take;
  }
  // Si une loi précédente n'est plus terminée, elle redevient la loi active ;
  // la loi suivante garde ses données mais redevient verrouillée.
  if (order) {
    for (const id of order) {
      const r = progress.laws[id];
      if (r && r.startedAt != null && !isCompleted(r)) { progress.activeLaw = id; break; }
    }
  }
}

export function startLaw(progress, lawId, rhythmHours, now, order) {
  if (!RHYTHMS.includes(rhythmHours)) throw new Error('rythme invalide');
  const phase = lawPhase(progress, lawId, order);
  if (phase !== 'available') throw new Error(`loi non disponible (${phase})`);
  const r = rec(progress, lawId);
  r.startedAt = now;
  r.rhythmHours = rhythmHours;
  r.elapsedMs = 0;
  progress.activeLaw = lawId;
  markActivity(progress, now);
  return r;
}

export function completeDiagnostic(progress, lawId, { answers, scores, plan }, now) {
  const r = rec(progress, lawId);
  r.diagnostic = { answers, scores, completedAt: now };
  r.plan = { actions: plan.map((id) => ({ id, done: false, doneAt: null, impossible: null })), replaced: [] };
  r.draft = null;
  markActivity(progress, now);
}

export function setActionDone(progress, lawId, actionId, done, now) {
  const a = rec(progress, lawId).plan.actions.find((x) => x.id === actionId);
  if (!a) throw new Error('action absente du plan');
  a.done = !!done;
  a.doneAt = done ? now : null;
  if (done) markActivity(progress, now);
}

export const IMPOSSIBLE_REASONS = ['no-occasion', 'schedule', 'regulation', 'unclear'];

/** Marque une action impossible et la remplace (replacementId peut être null s'il n'y a plus de candidate). */
export function markImpossible(progress, lawId, actionId, reason, replacementId, now) {
  if (!IMPOSSIBLE_REASONS.includes(reason)) throw new Error('raison invalide');
  const r = rec(progress, lawId);
  const i = r.plan.actions.findIndex((x) => x.id === actionId);
  if (i < 0) throw new Error('action absente du plan');
  r.plan.replaced.push({ id: actionId, reason, at: now, flagged: reason === 'regulation' });
  if (replacementId) {
    r.plan.actions[i] = { id: replacementId, done: false, doneAt: null, impossible: null };
  } else {
    r.plan.actions[i].impossible = { reason, at: now };
  }
}

/** Un journal par date locale ; une nouvelle saisie le même jour remplace la précédente. */
export function addJournal(progress, lawId, entry, now) {
  const r = rec(progress, lawId);
  const date = localDate(now);
  const clean = {
    date, at: now,
    tried: String(entry.tried || '').trim(),
    happened: String(entry.happened || '').trim(),
    redo: String(entry.redo || '').trim(),
  };
  if (!clean.tried && !clean.happened && !clean.redo) throw new Error('journal vide');
  r.journal = r.journal.filter((j) => j.date !== date);
  r.journal.push(clean);
  markActivity(progress, now);
  return clean;
}

export function completeBilan(progress, lawId, { answers, scores, self, synthesis }, now) {
  const r = rec(progress, lawId);
  if (!canOpenBilan(r)) throw new Error('bilan pas encore ouvert');
  r.bilan = { answers, scores, self, synthesis, completedAt: now };
  r.draft = null;
  markActivity(progress, now);
}

/** Progression avant/après par axe. */
export function progression(r) {
  const out = {};
  if (!r || !r.diagnostic || !r.bilan) return out;
  for (const k of Object.keys(r.diagnostic.scores)) {
    const a = r.diagnostic.scores[k];
    const b = r.bilan.scores[k];
    if (a != null && b != null) out[k] = { before: a, after: b, delta: b - a };
  }
  return out;
}

/** Profil global : dernier score connu (bilan, sinon diagnostic) moyenné par axe. */
export function globalProfile(progress) {
  const sums = {};
  const counts = {};
  for (const r of Object.values(progress.laws)) {
    const s = (r.bilan && r.bilan.scores) || (r.diagnostic && r.diagnostic.scores);
    if (!s) continue;
    for (const [k, v] of Object.entries(s)) {
      if (v == null) continue;
      sums[k] = (sums[k] || 0) + v;
      counts[k] = (counts[k] || 0) + 1;
    }
  }
  const out = {};
  for (const k of Object.keys(sums)) out[k] = Math.round(sums[k] / counts[k]);
  return out;
}
