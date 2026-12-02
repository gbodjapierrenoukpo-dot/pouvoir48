import { t, tx, txt } from '../../i18n/lang.js';
import { lawPhase, remainingMs, streak, globalProfile, getRecord, journalDates, MIN_JOURNAL_DATES } from '../../engine/cycle.js';
import { localDate } from '../../engine/clock.js';
import { radar } from '../components/radar.js';
import { duration } from '../components/format.js';
import { reviewsDue, nextUpcoming } from '../../engine/review.js';

export function currentLawId(app) {
  const p = app.progress;
  if (p.activeLaw) {
    const ph = lawPhase(p, p.activeLaw, app.order);
    if (ph !== 'done') return p.activeLaw;
  }
  return app.order.find((id) => ['available', 'diagnostic', 'practice', 'waiting'].includes(lawPhase(p, id, app.order))) || null;
}

export async function renderDashboard(app, el) {
  const p = app.progress;
  const now = app.now();
  const cur = currentLawId(app);
  let curCard = `<section class="card"><p>${t('dash.allDone')}</p></section>`;
  if (cur) {
    const meta = app.meta(cur);
    const phase = lawPhase(p, cur, app.order);
    const r = getRecord(p, cur);
    const timer = r && r.startedAt != null
      ? `<p class="big" data-live id="countdown">${t('dash.remaining', { t: duration(remainingMs(r)) })}</p>`
      : '';
    const needJournal = r && r.diagnostic && !(r.journal || []).some((j) => j.date === localDate(now)) && new Date(now).getHours() >= 18;
    const reminder = needJournal ? `<p class="hint">🕯 ${t('dash.journalReminder')}</p>` : '';
    const journals = r && r.diagnostic ? `<p class="muted">${t('dash.journals', { n: journalDates(r).size, m: MIN_JOURNAL_DATES })}</p>` : '';
    curCard = `<section class="card current">
      <p class="eyebrow">${t('dash.current')} · ${t('law.number', { n: meta.number })}</p>
      <h1>${tx(meta.title)}</h1>
      <p class="phase phase-${phase}">${t(`phase.${phase}`)}</p>
      ${timer}${journals}${reminder}
      <a class="btn primary" href="#/law/${cur}">${t('dash.open')}</a>
    </section>`;
  }

  const due = reviewsDue(p, app.order, now);
  const upcoming = nextUpcoming(p, app.order, now);
  const anyBilan = app.order.some((id) => { const r = p.laws[id]; return r && r.bilan && r.bilan.completedAt != null; });
  let reviewBody;
  if (due.length) {
    reviewBody = `<p><b>${t('dash.reviewsDue')}</b></p><ul class="due">${due.map((x) => {
      const m = app.meta(x.lawId);
      return `<li><a class="btn" href="#/review/${x.lawId}">${t('review.go')} · ${t('law.number', { n: m.number })} · ${t('review.stage', { s: x.stage })}</a></li>`;
    }).join('')}</ul>`;
  } else if (upcoming) {
    reviewBody = `<p class="muted">${t('dash.reviewNext', { n: app.meta(upcoming.lawId).number, s: upcoming.stage, t: duration(upcoming.dueAt - now) })}</p>`;
  } else {
    reviewBody = `<p class="muted">${anyBilan ? t('dash.reviewAll') : t('dash.reviewNone')}</p>`;
  }
  const tools = `<section class="card${due.length ? ' current' : ''}"><h2>${t('dash.reviews')}</h2>${reviewBody}</section>
    <div class="two">
      <section class="card"><h2>${t('dash.exam')}</h2>
        <p class="small">${anyBilan || p.exam ? t('dash.examText') : t('dash.examLocked')}</p>
        ${anyBilan || p.exam ? `<a class="btn" href="#/exam">${t('dash.examGo')}</a>` : ''}</section>
      <section class="card"><h2>${t('dash.carnet')}</h2>
        <p class="small">${t('dash.carnetText')}</p>
        <a class="btn" href="#/carnet">${t('dash.carnetGo')}</a></section>
    </div>`;

  const prof = globalProfile(p);
  const grid = app.index.laws.map((l) => {
    const ph = l.file ? lawPhase(p, l.id, app.order) : 'unavailable';
    const href = l.file && ph !== 'locked' ? `href="#/law/${l.id}"` : '';
    return `<a ${href} class="cell c-${ph}" title="${txt(l.title)}"><span>${l.number}</span></a>`;
  }).join('');
  const done = app.order.filter((id) => lawPhase(p, id, app.order) === 'done').length;

  el.innerHTML = `${curCard}
    ${tools}
    <section class="stats">
      <div class="stat"><b>${streak(p, now)}</b><span>${t('dash.streak')}</span></div>
      <div class="stat"><b>${done}/48</b><span>${t('dash.lawsDone')}</span></div>
    </section>
    <section class="card">
      <h2>${t('dash.profile')}</h2>
      ${Object.keys(prof).length ? radar(app.axes, prof) : `<p class="muted">${t('dash.profileEmpty')}</p>`}
      <ul class="legend">${Object.entries(app.axes).map(([k, v]) => `<li><b>${k}</b> ${tx(v)}</li>`).join('')}</ul>
    </section>
    <section class="card">
      <h2>${t('dash.progress')}</h2>
      <div class="grid48">${grid}</div>
      <p class="muted small">${t('dash.gridLegend')}</p>
    </section>`;

  const cd = el.querySelector('#countdown');
  if (cd && cur) cd.addEventListener('tick', () => { cd.innerHTML = t('dash.remaining', { t: duration(remainingMs(getRecord(p, cur))) }); });
}
