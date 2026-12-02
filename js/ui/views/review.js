// Révision espacée d'une loi (J+7, J+30) : retour après chaque réponse, note finale.

import { t, tx, tt } from '../../i18n/lang.js';
import { getRecord } from '../../engine/cycle.js';
import { nextReview, reviewItems, completeReview, PASS_SCORE } from '../../engine/review.js';
import { correctness } from '../../engine/scoring.js';
import { runItems, newRunState } from '../components/runner.js';
import { dateTime } from '../components/format.js';

export async function renderReview(app, id, el) {
  const law = await app.law(id);
  const p = app.progress;
  const r = getRecord(p, id);
  const nx = nextReview(r);
  const back = `<a class="btn" href="#/">${t('review.back')}</a>`;
  document.title = `${tt('review.title', { s: nx ? nx.stage : 7 })} · Pouvoir 48`;

  if (!law || !nx || nx.dueAt > app.now()) {
    const msg = !nx ? t('review.allDone') : t('review.notDue');
    el.innerHTML = `<section class="card"><p>${msg}</p>${back}</section>`;
    return;
  }
  const stage = nx.stage;
  const items = reviewItems(law, stage);
  const title = `<p class="eyebrow">${t('law.number', { n: law.number })} · ${t('review.stage', { s: stage })}</p>`;

  if (!r.reviewDraft || r.reviewDraft.stage !== stage) {
    el.innerHTML = `<section class="card">
      ${title}<h1>${t('review.title', { s: stage })}</h1>
      <h2>${tx(law.title)}</h2>
      <p>${t('review.intro', { p: PASS_SCORE })}</p>
      <button class="btn primary" id="go">${t('review.start')}</button>
    </section>`;
    el.querySelector('#go').addEventListener('click', async () => {
      r.reviewDraft = { stage, run: newRunState() };
      await app.save();
      app.render();
    });
    return;
  }

  const d = r.reviewDraft.run;
  const head = () => `${title}
    <div class="progress"><span style="width:${(100 * (d.i + (d.fb ? 1 : 0))) / items.length}%"></span></div>
    <p class="muted small">${t('quiz.step', { i: Math.min(d.i + 1, items.length), n: items.length })}</p>`;

  runItems({
    el, items, state: d, feedback: true, head,
    save: () => app.save(),
    onDone: async () => {
      const score = correctness(items, d.answers) ?? 0;
      app.heartbeat();
      const res = completeReview(p, id, stage, { answers: d.answers, score }, app.now());
      r.reviewDraft = null;
      await app.save();
      const nextTxt = res.next
        ? `<p>${t('review.nextOne', { s: res.next.stage, d: dateTime(res.next.dueAt) })}</p>`
        : `<p>${t('review.allDone')}</p>`;
      el.innerHTML = `<section class="card">
        ${title}<h1>${t('review.result', { s: score })}</h1>
        <p class="verdict ${res.passed ? 'ok' : 'ko'}">${res.passed ? t('review.passed') : t('review.failed', { p: PASS_SCORE })}</p>
        ${nextTxt}
        <a class="btn primary" href="#/">${t('review.back')}</a>
        <a class="btn" href="#/law/${id}">${tx(law.title)}</a>
      </section>`;
    },
  });
}
