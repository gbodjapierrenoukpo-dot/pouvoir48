// Carnet de formation : vue d'impression (PDF via le navigateur) et téléchargement JSON bilingue.

import { t, tx, tt, esc } from '../../i18n/lang.js';
import { buildReport } from '../../export/report.js';
import { download } from '../../store/backup.js';
import { dateTime, bar } from '../components/format.js';

function scoresList(list) {
  return `<ul class="scores">${list.map((s) => `<li><span class="lbl"><b>${s.id}</b> ${tx(s.label)}</span>${bar(s.score, s.target)}</li>`).join('')}</ul>`;
}

function lawSection(e) {
  const parts = [];
  parts.push(`<p class="muted small">${t('carnet.started', { d: dateTime(e.startedAt), h: e.rhythmHours })} · <span class="phase phase-${e.phase}">${t(`phase.${e.phase}`)}</span></p>`);
  if (e.diagnostic) parts.push(`<h3>${t('carnet.diagnostic')}</h3>${scoresList(e.diagnostic.scores)}`);
  if (e.plan.length) {
    parts.push(`<h3>${t('carnet.plan')}</h3><ul>${e.plan.map((a) => `<li>${a.level ? `<span class="muted small">${t(`level.${a.level}`)}</span> · ` : ''}${a.title ? tx(a.title) : esc(a.id)}
      — <b>${a.done ? t('carnet.done') : t('carnet.notDone')}</b>${a.impossible ? ` (${tx(a.impossible.reason)})` : ''}</li>`).join('')}</ul>`);
  }
  if (e.replaced.length) {
    parts.push(`<h3>${t('carnet.replaced')}</h3><ul>${e.replaced.map((x) => `<li>${x.title ? tx(x.title) : esc(x.id)} · ${tx(x.reason)}</li>`).join('')}</ul>`);
  }
  if (e.journal.length) {
    parts.push(`<h3>${t('carnet.journal')}</h3>${e.journal.map((j) => `<div class="jentry"><p class="muted small">${esc(j.date)}</p>
      ${j.tried ? `<p><b>${t('journal.tried')}</b> — ${esc(j.tried)}</p>` : ''}
      ${j.happened ? `<p><b>${t('journal.happened')}</b> — ${esc(j.happened)}</p>` : ''}
      ${j.redo ? `<p><b>${t('journal.redo')}</b> — ${esc(j.redo)}</p>` : ''}</div>`).join('')}`);
  }
  if (e.bilan) {
    const rows = e.bilan.progression.map((g) => `<li><span class="lbl">${tx(g.label)}</span>
      <span class="ba">${g.before} → <b>${g.after}</b> <em class="${g.delta >= 0 ? 'up' : 'down'}">(${g.delta > 0 ? '+' : ''}${g.delta})</em></span></li>`).join('');
    parts.push(`<h3>${t('carnet.bilan')}</h3><ul class="scores">${rows}</ul>`);
    if (e.bilan.self.length) parts.push(`<h3>${t('carnet.self')}</h3><ul>${e.bilan.self.map((s) => `<li>${tx(s.prompt)} — <b>${s.value ?? '—'}</b></li>`).join('')}</ul>`);
    const s = e.bilan.synthesis;
    parts.push(`<h3>${t('synth.title')}</h3>${['retained', 'command', 'vulnerability'].map((k) => `<p><b>${t(`synth.${k}`)}</b> — ${esc(s[k] || '—')}</p>`).join('')}`);
    parts.push(`<h3>${t('carnet.reviews')}</h3><ul>${e.reviews.map((rv) => `<li>${t('review.stage', { s: rv.stage })} — ${rv.passedAt != null
      ? t('law.reviewPassed', { b: rv.best }) : rv.attempts ? t('law.reviewRetry', { d: dateTime(e.nextReview ? e.nextReview.dueAt : rv.passedAt), b: rv.best }) : t('carnet.notYet')}</li>`).join('')}</ul>`);
  }
  return `<section class="card carnet-law">
    <p class="eyebrow">${t('law.number', { n: e.number })}</p>
    <h2>${tx(e.title)}</h2>
    ${parts.join('')}
  </section>`;
}

export async function renderCarnet(app, el) {
  const p = app.progress;
  document.title = `${tt('carnet.title')} · Pouvoir 48`;
  const laws = {};
  for (const id of app.order) {
    const r = p.laws[id];
    if (r && r.startedAt != null) laws[id] = await app.law(id);
  }
  const now = app.now();
  const rep = buildReport({ progress: p, index: app.index, axes: app.axes, laws, ui: app.ui, order: app.order, now });
  const exams = rep.exams.length ? `<section class="card"><h2>${t('carnet.exams')}</h2><ul>${rep.exams.map((x) => `<li>${t('exam.historyRow', { d: dateTime(x.at), n: x.size, s: x.score })}</li>`).join('')}</ul></section>` : '';
  el.innerHTML = `<article class="carnet">
    <section class="card">
      <h1>${t('carnet.title')}</h1>
      <p class="muted small">${t('carnet.generated', { d: dateTime(now) })}</p>
      <p class="noprint">${t('carnet.intro')}</p>
      <div class="noprint">
        <button class="btn primary" id="print">${t('carnet.print')}</button>
        <button class="btn" id="json">${t('carnet.json')}</button>
        <p class="muted small">${t('carnet.printTip')}</p>
      </div>
    </section>
    ${rep.profile.length ? `<section class="card"><h2>${t('carnet.profile')}</h2>${scoresList(rep.profile)}</section>` : ''}
    ${rep.laws.length ? rep.laws.map(lawSection).join('') : `<section class="card"><p>${t('carnet.empty')}</p></section>`}
    ${exams}
  </article>`;
  el.querySelector('#print').addEventListener('click', () => window.print());
  el.querySelector('#json').addEventListener('click', () => {
    const d = new Date(now).toISOString().slice(0, 10);
    download(`pouvoir48-carnet-${d}.json`, JSON.stringify(rep, null, 2));
  });
}
