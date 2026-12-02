// Révision espacée : J+7 puis J+30 après le bilan d'une loi.
// Réussite à partir de 60 % de bonnes réponses ; un échec redonne la révision 3 jours plus tard.
// Logique pure, heure injectée.

import { HOUR, markActivity } from './cycle.js';
import { ROLLBACK_TOLERANCE_MS } from './clock.js';

export const DAY = 24 * HOUR;
export const REVIEW_DAYS = [7, 30];
export const PASS_SCORE = 60;
export const RETRY_DAYS = 3;

function stages(r) {
  if (!r.reviews) r.reviews = {};
  return r.reviews;
}

function stageRec(r, stage) {
  const s = stages(r);
  if (!s[stage]) s[stage] = { attempts: [], passedAt: null };
  return s[stage];
}

function bilanAt(r) {
  return r && r.bilan && r.bilan.completedAt != null ? r.bilan.completedAt : null;
}

/** Prochaine révision à faire pour une loi : { stage, dueAt } ou null (rien à réviser ou tout réussi). */
export function nextReview(r) {
  const base = bilanAt(r);
  if (base == null) return null;
  const all = (r.reviews || {});
  for (const stage of REVIEW_DAYS) {
    const s = all[stage];
    if (s && s.passedAt != null) continue;
    let dueAt = base + stage * DAY;
    if (s && s.attempts.length) dueAt = Math.max(dueAt, s.attempts[s.attempts.length - 1].at + RETRY_DAYS * DAY);
    return { stage, dueAt };
  }
  return null;
}

/** Révisions dues maintenant, triées de la plus ancienne à la plus récente. */
export function reviewsDue(progress, order, now) {
  const out = [];
  for (const id of order) {
    const nx = nextReview(progress.laws[id]);
    if (nx && nx.dueAt <= now) out.push({ lawId: id, ...nx });
  }
  return out.sort((a, b) => a.dueAt - b.dueAt);
}

/** Prochaine révision à venir (pas encore due), toutes lois confondues. */
export function nextUpcoming(progress, order, now) {
  let best = null;
  for (const id of order) {
    const nx = nextReview(progress.laws[id]);
    if (nx && nx.dueAt > now && (!best || nx.dueAt < best.dueAt)) best = { lawId: id, ...nx };
  }
  return best;
}

/**
 * Items d'une révision. J+7 : les 3 items de révision de la loi.
 * J+30 : les mêmes, plus le repérage et le classement du bilan (rappel plus exigeant).
 */
export function reviewItems(law, stage) {
  const base = law.review.items.slice();
  if (stage !== 30) return base;
  const extra = [];
  for (const type of ['spot', 'rank']) {
    const it = law.bilan.items.find((x) => x.type === type);
    if (it) extra.push(it);
  }
  return base.concat(extra);
}

export function completeReview(progress, lawId, stage, { answers, score }, now) {
  if (!REVIEW_DAYS.includes(stage)) throw new Error('étape de révision invalide');
  const r = progress.laws[lawId];
  const nx = nextReview(r);
  if (!nx || nx.stage !== stage) throw new Error('révision non attendue');
  if (now < nx.dueAt) throw new Error('révision pas encore due');
  if (typeof score !== 'number' || score < 0 || score > 100) throw new Error('score invalide');
  const s = stageRec(r, stage);
  s.attempts.push({ at: now, score, answers });
  if (score >= PASS_SCORE) s.passedAt = now;
  markActivity(progress, now);
  return { passed: score >= PASS_SCORE, next: nextReview(r) };
}

/** Résumé d'une loi : par étape, meilleure note, réussite, nombre d'essais. */
export function reviewSummary(r) {
  return REVIEW_DAYS.map((stage) => {
    const s = (r && r.reviews && r.reviews[stage]) || { attempts: [], passedAt: null };
    const best = s.attempts.length ? Math.max(...s.attempts.map((a) => a.score)) : null;
    return { stage, attempts: s.attempts.length, best, passedAt: s.passedAt };
  });
}

/**
 * Après un retour d'horloge : annule les essais (révisions, examens) datés dans un futur
 * qui n'a pas encore eu lieu. Retourne le nombre d'essais annulés.
 */
export function dropFutureAttempts(progress, now) {
  const limit = now + ROLLBACK_TOLERANCE_MS;
  let dropped = 0;
  for (const r of Object.values(progress.laws)) {
    if (!r.reviews) continue;
    for (const s of Object.values(r.reviews)) {
      const keep = s.attempts.filter((a) => a.at <= limit);
      dropped += s.attempts.length - keep.length;
      s.attempts = keep;
      const ok = keep.find((a) => a.score >= PASS_SCORE);
      s.passedAt = ok ? ok.at : null;
    }
  }
  if (Array.isArray(progress.exams)) {
    const keep = progress.exams.filter((e) => e.at <= limit);
    dropped += progress.exams.length - keep.length;
    progress.exams = keep;
  }
  return dropped;
}
