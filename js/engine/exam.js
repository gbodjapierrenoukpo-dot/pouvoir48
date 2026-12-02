// Mode examen : questions mélangées des lois dont le bilan est validé, sans retour
// immédiat, temps global limité, corrigé à la fin. Logique pure, heure et graine injectées.

import { scoreQuiz, correctness } from './scoring.js';
import { markActivity } from './cycle.js';

export const EXAM_SIZES = [10, 20];
export const EXAM_SECONDS_PER_ITEM = 75;
export const EXAM_HISTORY_MAX = 30;

/** Générateur pseudo-aléatoire reproductible (mulberry32). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(arr, rand) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Réserve de questions : révision + bilan de chaque loi fournie. */
export function examPool(laws) {
  return laws.map((law) => ({
    lawId: law.id,
    items: law.review.items.concat(law.bilan.items).map((it) => it.id),
  }));
}

/**
 * Tirage équilibré : chaque loi est mélangée, puis on prend une question par loi à tour
 * de rôle (lois dans un ordre mélangé), jusqu'à la taille voulue.
 * @returns {{lawId:string, itemId:string}[]}
 */
export function buildExam(pool, size, seed) {
  if (!EXAM_SIZES.includes(size)) throw new Error('taille d\'examen invalide');
  if (!pool.length) throw new Error('aucune loi terminée');
  const rand = rng(seed);
  const queues = shuffle(pool, rand).map((p) => ({ lawId: p.lawId, items: shuffle(p.items, rand) }));
  const out = [];
  let k = 0;
  while (out.length < size && queues.some((q) => q.items.length)) {
    const q = queues[k % queues.length];
    if (q.items.length) out.push({ lawId: q.lawId, itemId: q.items.shift() });
    k++;
  }
  return out;
}

export function findItem(law, itemId) {
  return law.review.items.find((x) => x.id === itemId) || law.bilan.items.find((x) => x.id === itemId)
    || law.diagnostic.items.find((x) => x.id === itemId) || null;
}

export function startExam(progress, entries, now) {
  if (progress.exam) throw new Error('examen déjà en cours');
  if (!entries.length) throw new Error('examen vide');
  progress.exam = {
    startedAt: now,
    deadline: now + entries.length * EXAM_SECONDS_PER_ITEM * 1000,
    entries,
    answers: {},
    i: 0,
  };
  markActivity(progress, now);
  return progress.exam;
}

export function answerExam(progress, itemId, answer) {
  const ex = progress.exam;
  if (!ex) throw new Error('pas d\'examen en cours');
  if (!ex.entries.some((e) => e.itemId === itemId)) throw new Error('question hors examen');
  ex.answers[itemId] = answer;
}

export function examExpired(progress, now) {
  return !!progress.exam && now >= progress.exam.deadline;
}

/**
 * Note d'un examen. Une question sans réponse compte 0.
 * @param {{lawId, itemId}[]} entries
 * @param {(lawId:string)=>object} lawOf  accès au contenu d'une loi
 */
export function gradeExam(entries, lawOf, answers) {
  let sum = 0;
  const perLaw = {};
  const byAxisItems = [];
  const byAxisAnswers = {};
  let answered = 0;
  for (const e of entries) {
    const item = findItem(lawOf(e.lawId), e.itemId);
    if (!item) throw new Error(`question introuvable: ${e.itemId}`);
    const ans = answers[e.itemId];
    const c = ans ? correctness([item], { [item.id]: ans }) : 0;
    if (ans) { answered++; byAxisItems.push(item); byAxisAnswers[item.id] = ans; }
    sum += c || 0;
    const pl = perLaw[e.lawId] || (perLaw[e.lawId] = { sum: 0, n: 0 });
    pl.sum += c || 0; pl.n++;
  }
  const out = {};
  for (const [k, v] of Object.entries(perLaw)) out[k] = Math.round(v.sum / v.n);
  const perAxis = scoreQuiz(byAxisItems, byAxisAnswers);
  return {
    score: entries.length ? Math.round(sum / entries.length) : 0,
    answered,
    total: entries.length,
    perLaw: out,
    perAxis,
  };
}

export function finishExam(progress, grade, now) {
  const ex = progress.exam;
  if (!ex) throw new Error('pas d\'examen en cours');
  if (!Array.isArray(progress.exams)) progress.exams = [];
  const rec = {
    at: now, startedAt: ex.startedAt, size: ex.entries.length,
    entries: ex.entries, answers: ex.answers,
    score: grade.score, answered: grade.answered, perLaw: grade.perLaw, perAxis: grade.perAxis,
  };
  progress.exams.push(rec);
  if (progress.exams.length > EXAM_HISTORY_MAX) progress.exams.splice(0, progress.exams.length - EXAM_HISTORY_MAX);
  progress.exam = null;
  markActivity(progress, now);
  return rec;
}

export function abandonExam(progress) {
  progress.exam = null;
}

/** Réponse « idéale » d'un item, pour le corrigé : id d'option, ou ordre pour un classement. */
export function bestAnswer(item) {
  if (item.type === 'spot') return { optionId: item.options.find((o) => o.correct).id };
  if (item.type === 'rank') return { order: item.idealOrder.slice() };
  if (item.type === 'choice') {
    const total = (o) => Object.values(o.weights || {}).reduce((x, y) => x + y, 0);
    const best = item.options.reduce((a, b) => (total(b) > total(a) ? b : a));
    return { optionId: best.id };
  }
  return null; // scénario ramifié : le corrigé montre les retours du chemin suivi
}
