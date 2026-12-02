// Pratique terrain : plan de 3 actions, compte à rebours, journal du soir, accès au bilan.

import { t, tx, esc } from '../../i18n/lang.js';
import { getRecord, lawPhase, remainingMs, canOpenBilan, setActionDone, markImpossible, addJournal, IMPOSSIBLE_REASONS, journalDates, MIN_JOURNAL_DATES, requiredMs, BILAN_OPENS_BEFORE_END_H, HOUR } from '../../engine/cycle.js';
import { localDate } from '../../engine/clock.js';
import { replacementFor } from '../../engine/plan.js';
import { duration, bar, dateTime } from '../components/format.js';

export async function renderPractice(app, id, el) {
  const law = await app.law(id);
  const p = app.progress;
  const phase = lawPhase(p, id, app.order);
  const r = getRecord(p, id);
  if (!r || !r.diagnostic) { app.go(`#/law/${id}`); return; }
  const now = app.now();
  const today = localDate(now);
  const todays = r.journal.find((j) => j.date === today) || {};
  const byId = Object.fromEntries(law.actions.map((a) => [a.id, a]));

  const scores = law.axes.map((ax) => `<li><span class="lbl">${tx(ax.label)}</span>${bar(r.diagnostic.scores[ax.id], ax.target)}
      <span class="muted small">${tx(r.diagnostic.scores[ax.id] < ax.target[0] ? ax.low : r.diagnostic.scores[ax.id] > ax.target[1] ? ax.high : app.ui['practice.inZone'])}</span></li>`).join('');

  const actions = r.plan.actions.map((pa) => {
    const a = byId[pa.id];
    if (pa.impossible) {
      return `<article class="card action impossible"><p>${t('practice.noReplacement')}</p><p class="muted">${tx(a.title)}</p></article>`;
    }
    return `<article class="card action ${pa.done ? 'done' : ''}">
      <p class="eyebrow">${t(`level.${a.level}`)} · ${t('practice.minutes', { n: a.durationMin })}</p>
      <h3>${tx(a.title)}</h3>
      <p><b>${t('practice.context')}</b> ${tx(a.context)}</p>
      <p><b>${t('practice.steps')}</b> ${tx(a.steps)}</p>
      <p class="safety"><b>⚠ ${t('practice.safety')}</b> ${tx(a.safety)}</p>
      <p class="success"><b>✓ ${t('practice.success')}</b> ${tx(a.success)}</p>
      <div class="row">
        <label class="check"><input type="checkbox" data-done="${esc(a.id)}" ${pa.done ? 'checked' : ''}> ${t('practice.done')}</label>
        ${pa.done ? '' : `<details class="imp"><summary>${t('practice.impossible')}</summary>
          <form data-imp="${esc(a.id)}"><select name="reason" required>
            ${IMPOSSIBLE_REASONS.map((k) => `<option value="${k}">${t(`reason.${k}`)}</option>`).join('')}
          </select><button class="btn small" type="submit">${t('practice.replace')}</button></form></details>`}
      </div>
    </article>`;
  }).join('');

  const bilanOpen = canOpenBilan(r);
  const opensIn = Math.max(0, requiredMs(r) - BILAN_OPENS_BEFORE_END_H * HOUR - r.elapsedMs);
  const bilanBtn = phase !== 'practice' ? ''
    : bilanOpen ? `<a class="btn primary" href="#/law/${id}/bilan">${t('practice.bilan')}</a>`
      : `<button class="btn" disabled>${t('practice.bilanIn', { t: duration(opensIn) })}</button>`;

  const journalList = r.journal.slice().sort((a, b) => b.at - a.at).map((j) => `<details class="jentry"><summary>${esc(j.date)}</summary>
    <p><b>${t('journal.tried')}</b> ${esc(j.tried)}</p><p><b>${t('journal.happened')}</b> ${esc(j.happened)}</p><p><b>${t('journal.redo')}</b> ${esc(j.redo)}</p></details>`).join('');

  const evening = new Date(now).getHours() >= 18;
  el.innerHTML = `
    <p class="eyebrow">${t('law.number', { n: law.number })} · ${t(`phase.${phase}`)}</p>
    <h1>${tx(law.title)}</h1>
    <section class="card timerbox">
      <p class="big" data-live id="cd">${t('dash.remaining', { t: duration(remainingMs(r)) })}</p>
      <p class="muted small">${t('practice.started', { d: dateTime(r.startedAt), h: r.rhythmHours })}</p>
      <p class="muted small">${t('dash.journals', { n: journalDates(r).size, m: MIN_JOURNAL_DATES })}</p>
      ${bilanBtn}
    </section>
    <section class="card"><h2>${t('practice.profile')}</h2><ul class="scores">${scores}</ul></section>
    <h2>${t('practice.plan')}</h2>
    ${actions}
    <section class="card journal ${evening && !todays.at ? 'remind' : ''}">
      <h2>${t('journal.title')} · ${esc(today)}</h2>
      ${evening && !todays.at ? `<p class="hint">🕯 ${t('dash.journalReminder')}</p>` : ''}
      <form id="journal">
        <label class="field"><span>${t('journal.tried')}</span><textarea name="tried" rows="2">${esc(todays.tried || '')}</textarea></label>
        <label class="field"><span>${t('journal.happened')}</span><textarea name="happened" rows="2">${esc(todays.happened || '')}</textarea></label>
        <label class="field"><span>${t('journal.redo')}</span><textarea name="redo" rows="2">${esc(todays.redo || '')}</textarea></label>
        <button class="btn" type="submit">${t('journal.save')}</button>
      </form>
      ${journalList}
    </section>`;

  const cd = el.querySelector('#cd');
  cd.addEventListener('tick', () => { cd.innerHTML = t('dash.remaining', { t: duration(remainingMs(r)) }); });

  el.querySelectorAll('[data-done]').forEach((c) => c.addEventListener('change', async () => {
    app.heartbeat();
    setActionDone(p, id, c.dataset.done, c.checked, app.now());
    await app.save(); app.render();
  }));
  el.querySelectorAll('[data-imp]').forEach((f) => f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const aid = f.dataset.imp;
    const reason = new FormData(f).get('reason');
    const used = new Set([...r.plan.actions.map((x) => x.id), ...r.plan.replaced.map((x) => x.id)]);
    const rep = replacementFor(law, r.diagnostic.scores, aid, used);
    markImpossible(p, id, aid, reason, rep, app.now());
    await app.save();
    app.flash.push({ kind: rep ? 'ok' : 'warn', key: rep ? 'practice.replaced' : 'practice.noReplacement' });
    app.render();
  }));
  el.querySelector('#journal').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      app.heartbeat();
      addJournal(p, id, { tried: fd.get('tried'), happened: fd.get('happened'), redo: fd.get('redo') }, app.now());
      await app.save();
      app.flash.push({ kind: 'ok', key: 'journal.saved' });
    } catch {
      app.flash.push({ kind: 'warn', key: 'journal.empty' });
    }
    app.render();
  });
}
