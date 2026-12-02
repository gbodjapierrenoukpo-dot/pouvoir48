// Carnet bilingue : rassemble la progression et le contenu des lois en un document
// autonome {fr, ru}, utilisé pour la vue d'impression (PDF) et le téléchargement JSON.
// Logique pure : aucun accès au DOM ni au réseau.

import { lawPhase, progression, globalProfile, journalDates } from '../engine/cycle.js';
import { reviewSummary, nextReview } from '../engine/review.js';

export const REPORT_VERSION = 1;

const pick = (o) => (o ? { fr: o.fr, ru: o.ru } : null);

function axisScores(scores, law, axes) {
  if (!scores) return [];
  return Object.entries(scores)
    .filter(([, v]) => v != null)
    .map(([id, score]) => {
      const la = law && law.axes.find((a) => a.id === id);
      return { id, label: pick(la ? la.label : axes[id]), score, target: la ? la.target : null };
    });
}

/**
 * @param {object} o
 * @param {object} o.progress   progression complète
 * @param {object} o.index      content/index.json
 * @param {object} o.axes       content/axes.json
 * @param {object} o.laws       { [lawId]: contenu de la loi } pour les lois commencées
 * @param {object} o.ui         content/ui.json (libellés des raisons « impossible »)
 * @param {string[]} o.order    lois disponibles, dans l'ordre
 * @param {number} o.now
 */
export function buildReport({ progress, index, axes, laws, ui, order, now }) {
  const reason = (code) => pick(ui[`reason.${code}`]) || { fr: code, ru: code };
  const out = {
    app: 'pouvoir48',
    kind: 'report',
    version: REPORT_VERSION,
    generatedAt: now,
    settings: { rhythmHours: progress.settings.rhythmHours },
    profile: Object.entries(globalProfile(progress)).map(([id, score]) => ({ id, label: pick(axes[id]), score })),
    laws: [],
    exams: [],
  };

  for (const meta of index.laws) {
    const r = progress.laws[meta.id];
    if (!r || r.startedAt == null) continue;
    const law = laws[meta.id];
    const actionOf = (id) => law && law.actions.find((a) => a.id === id);
    const entry = {
      id: meta.id,
      number: meta.number,
      title: { fr: meta.title.fr, ru: meta.title.ru, en: meta.title.en },
      phase: lawPhase(progress, meta.id, order),
      startedAt: r.startedAt,
      rhythmHours: r.rhythmHours,
      elapsedMs: r.elapsedMs,
      diagnostic: r.diagnostic ? { completedAt: r.diagnostic.completedAt, scores: axisScores(r.diagnostic.scores, law, axes) } : null,
      plan: r.plan ? r.plan.actions.map((a) => {
        const def = actionOf(a.id);
        return {
          id: a.id,
          level: def ? def.level : null,
          title: def ? pick(def.title) : null,
          done: !!a.done,
          doneAt: a.doneAt,
          impossible: a.impossible ? { reason: reason(a.impossible.reason), at: a.impossible.at } : null,
        };
      }) : [],
      replaced: r.plan ? r.plan.replaced.map((x) => {
        const def = actionOf(x.id);
        return { id: x.id, title: def ? pick(def.title) : null, reason: reason(x.reason), at: x.at };
      }) : [],
      journal: (r.journal || []).slice().sort((a, b) => a.at - b.at)
        .map((j) => ({ date: j.date, tried: j.tried, happened: j.happened, redo: j.redo })),
      journalDays: journalDates(r).size,
      bilan: null,
      reviews: reviewSummary(r),
      nextReview: nextReview(r),
    };
    if (r.bilan) {
      const prog = progression(r);
      entry.bilan = {
        completedAt: r.bilan.completedAt,
        scores: axisScores(r.bilan.scores, law, axes),
        progression: Object.entries(prog).map(([id, g]) => ({
          id, label: pick((law && law.axes.find((a) => a.id === id) || {}).label || axes[id]), ...g,
        })),
        self: law ? law.bilan.selfAssessment.map((q) => ({ prompt: pick(q.prompt), value: (r.bilan.self || {})[q.id] ?? null })) : [],
        synthesis: { ...(r.bilan.synthesis || {}) },
      };
    }
    out.laws.push(entry);
  }

  for (const e of progress.exams || []) {
    out.exams.push({
      at: e.at,
      size: e.size,
      answered: e.answered,
      score: e.score,
      perLaw: Object.entries(e.perLaw || {}).map(([id, score]) => {
        const meta = index.laws.find((l) => l.id === id);
        return { id, number: meta ? meta.number : null, title: meta ? pick(meta.title) : null, score };
      }),
    });
  }
  return out;
}
