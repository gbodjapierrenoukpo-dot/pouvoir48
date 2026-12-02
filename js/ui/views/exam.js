// Mode examen : préparation, épreuve chronométrée sans retour, note et corrigé, historique.

import { t, tx, tt } from '../../i18n/lang.js';
import {
  examPool, buildExam, startExam, gradeExam, finishExam, abandonExam, findItem, bestAnswer,
  EXAM_SIZES, EXAM_SECONDS_PER_ITEM,
} from '../../engine/exam.js';
import { correctness } from '../../engine/scoring.js';
import { runItems, newRunState } from '../components/runner.js';
import { dateTime, bar } from '../components/format.js';

function completedIds(app) {
  return app.order.filter((id) => {
    const r = app.progress.laws[id];
    return r && r.bilan && r.bilan.completedAt != null;
  });
}

async function lawsFor(app, ids) {
  const out = {};
  for (const id of ids) out[id] = await app.law(id);
  return out;
}

const mmss = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function optText(item, id) {
  const o = item.options.find((x) => x.id === id);
  return o ? tx(o.text) : '';
}

/** Corrigé d'une question. */
function correctionRow(item, ans, n) {
  const pct = ans ? (correctness([item], { [item.id]: ans }) ?? 0) : 0;
  let mine = `<em>${t('exam.noAnswer')}</em>`;
  let best = '';
  if (item.type === 'branching') {
    const prompt = tx(item.nodes[item.start].prompt);
    const steps = ans && ans.path ? ans.path.map((s) => {
      const node = item.nodes[s.node];
      const o = node.options.find((x) => x.id === s.optionId);
      return `<li>${tx(o.text)}<br><span class="muted small">${tx(o.feedback)}</span></li>`;
    }).join('') : '';
    if (steps) mine = `<p class="small"><b>${t('exam.path')}</b></p><ol class="ranked">${steps}</ol>`;
    return `<li class="corr"><p class="small muted">${n}. · ${pct} %</p><p><b>${prompt}</b></p>${mine}</li>`;
  }
  if (ans) {
    if (item.type === 'rank') mine = `<ol class="ranked">${ans.order.map((id) => `<li>${optText(item, id)}</li>`).join('')}</ol>`;
    else if (ans.optionId == null) mine = `<em>${t('exam.timeoutAnswer')}</em>`;
    else mine = optText(item, ans.optionId);
  }
  const b = bestAnswer(item);
  if (item.type === 'rank') {
    best = `<ol class="ranked">${b.order.map((id) => {
      const o = item.options.find((x) => x.id === id);
      return `<li>${tx(o.text)}<br><span class="muted small">${tx(o.feedback)}</span></li>`;
    }).join('')}</ol>`;
  } else {
    const o = item.options.find((x) => x.id === b.optionId);
    best = `${tx(o.text)}<br><span class="muted small">${tx(o.feedback)}</span>`;
  }
  return `<li class="corr"><p class="small muted">${n}. · ${pct} %</p>
    <p><b>${tx(item.prompt)}</b></p>
    <p class="small"><b>${t('exam.yourAnswer')} :</b> ${mine}</p>
    <p class="small"><b>${t('exam.best')} :</b> ${best}</p></li>`;
}

async function renderResult(app, el, rec, expired) {
  const laws = await lawsFor(app, [...new Set(rec.entries.map((e) => e.lawId))]);
  const perLaw = Object.entries(rec.perLaw).map(([id, s]) => {
    const meta = app.meta(id);
    return `<li><span class="lbl">${t('law.number', { n: meta.number })} · ${tx(meta.title)}</span>${bar(s)}</li>`;
  }).join('');
  const perAxis = Object.entries(rec.perAxis || {}).filter(([, v]) => v != null)
    .map(([k, v]) => `<li><span class="lbl"><b>${k}</b> ${tx(app.axes[k])}</span>${bar(v)}</li>`).join('');
  const corr = rec.entries.map((e, i) => correctionRow(findItem(laws[e.lawId], e.itemId), rec.answers[e.itemId], i + 1)).join('');
  el.innerHTML = `<section class="card">
      <p class="eyebrow">${t('exam.title')} · ${tx(dateTime(rec.at))}</p>
      <h1>${t('exam.result', { s: rec.score })}</h1>
      <p class="muted">${t('exam.answered', { a: rec.answered, n: rec.size })}</p>
      ${expired ? `<p class="verdict ko">${t('exam.expired')}</p>` : ''}
      <a class="btn primary" href="#/exam">${t('exam.again')}</a>
      <a class="btn" href="#/">${t('review.back')}</a>
    </section>
    <section class="card"><h2>${t('exam.perLaw')}</h2><ul class="scores">${perLaw}</ul></section>
    ${perAxis ? `<section class="card"><h2>${t('exam.perAxis')}</h2><ul class="scores">${perAxis}</ul></section>` : ''}
    <section class="card"><h2>${t('exam.correction')}</h2><ol class="corrections">${corr}</ol></section>`;
}

async function finalize(app, el, expired) {
  const p = app.progress;
  const ex = p.exam;
  const laws = await lawsFor(app, [...new Set(ex.entries.map((e) => e.lawId))]);
  ex.answers = { ...ex.run.answers };
  const g = gradeExam(ex.entries, (id) => laws[id], ex.answers);
  app.heartbeat();
  const rec = finishExam(p, g, app.now());
  await app.save();
  await renderResult(app, el, rec, expired);
}

export async function renderExam(app, sub, el) {
  const p = app.progress;
  if (!Array.isArray(p.exams)) p.exams = [];
  document.title = `${tt('exam.title')} · Pouvoir 48`;

  // Consultation d'un examen passé : #/exam/<n>
  if (sub != null && sub !== '' && p.exams[Number(sub)]) {
    await renderResult(app, el, p.exams[Number(sub)], false);
    return;
  }

  // Examen en cours
  if (p.exam) {
    if (!p.exam.run) p.exam.run = newRunState();
    if (app.now() >= p.exam.deadline) { await finalize(app, el, true); return; }
    const ex = p.exam;
    const laws = await lawsFor(app, [...new Set(ex.entries.map((e) => e.lawId))]);
    const items = ex.entries.map((e) => findItem(laws[e.lawId], e.itemId));
    let stopRun = null;
    let clock = null;
    const head = () => `<p class="eyebrow">${t('exam.title')} · ${t('exam.question', { i: Math.min(ex.run.i + 1, items.length), n: items.length })}</p>
      <div class="progress"><span style="width:${(100 * ex.run.i) / items.length}%"></span></div>
      <p class="big small" id="gt">${t('exam.timeLeft', { t: mmss(ex.deadline - app.now()) })}</p>`;
    const done = async (expired) => {
      if (clock) { clearInterval(clock); clock = null; }
      if (stopRun) stopRun();
      if (app.progress.exam === ex) await finalize(app, el, expired);
    };
    const wrap = document.createElement('div');
    el.innerHTML = '';
    el.appendChild(wrap);
    const foot = document.createElement('p');
    foot.innerHTML = `<button class="btn ghost" id="abandon">${t('exam.abandon')}</button>`;
    el.appendChild(foot);
    foot.querySelector('#abandon').addEventListener('click', async () => {
      if (!confirm(tt('exam.abandonConfirm'))) return;
      if (clock) clearInterval(clock);
      if (stopRun) stopRun();
      abandonExam(p);
      await app.save();
      app.go('#/exam');
    });
    stopRun = runItems({
      el: wrap, items, state: ex.run, feedback: false, head,
      save: () => app.save(),
      onDone: () => { foot.remove(); return done(false); },
    });
    clock = setInterval(() => {
      const left = ex.deadline - app.now();
      const gt = el.querySelector('#gt');
      if (gt) gt.innerHTML = t('exam.timeLeft', { t: mmss(left) });
      if (left <= 0) { foot.remove(); done(true); }
    }, 1000);
    window.addEventListener('hashchange', () => { if (clock) clearInterval(clock); }, { once: true });
    return;
  }

  // Préparation
  const ids = completedIds(app);
  const history = p.exams.map((e, i) => ({ e, i })).reverse()
    .map(({ e, i }) => `<li><a href="#/exam/${i}">${t('exam.historyRow', { d: dateTime(e.at), n: e.size, s: e.score })}</a></li>`).join('');
  const histCard = `<section class="card"><h2>${t('exam.history')}</h2>${history ? `<ul>${history}</ul>` : `<p class="muted">${t('exam.historyEmpty')}</p>`}</section>`;
  if (!ids.length) {
    el.innerHTML = `<section class="card"><h1>${t('exam.title')}</h1><p>${t('exam.locked')}</p><a class="btn" href="#/">${t('review.back')}</a></section>${histCard}`;
    return;
  }
  const laws = await lawsFor(app, ids);
  const pool = examPool(ids.map((id) => laws[id]));
  const avail = pool.reduce((n, x) => n + x.items.length, 0);
  el.innerHTML = `<section class="card">
      <h1>${t('exam.title')}</h1>
      <p>${t('exam.intro', { s: EXAM_SECONDS_PER_ITEM })}</p>
      <p class="muted small">${t('exam.available', { n: avail, l: ids.length })}</p>
      <form id="setup">
        <h3>${t('exam.size')}</h3>
        <div class="choices">${EXAM_SIZES.filter((n, k) => k === 0 || avail > EXAM_SIZES[k - 1]).map((n, k) => `<label class="radio"><input type="radio" name="size" value="${n}" ${k === 0 ? 'checked' : ''}> ${t('exam.sizeN', { n: Math.min(n, avail) })}</label>`).join('')}</div>
        <button class="btn primary" type="submit">${t('exam.start')}</button>
      </form>
    </section>${histCard}`;
  el.querySelector('#setup').addEventListener('submit', async (e) => {
    e.preventDefault();
    const size = Number(new FormData(e.target).get('size'));
    const entries = buildExam(pool, size, (Date.now() ^ Math.floor(Math.random() * 2 ** 31)) >>> 0);
    app.heartbeat();
    const ex = startExam(p, entries, app.now());
    ex.run = newRunState();
    await app.save();
    app.render();
  });
}
