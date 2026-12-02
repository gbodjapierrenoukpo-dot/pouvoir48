import { t, tx, tt, esc } from '../../i18n/lang.js';
import { lawPhase, getRecord, startLaw, RHYTHMS, remainingMs, journalDates, MIN_JOURNAL_DATES, progression, requiredMs } from '../../engine/cycle.js';
import { duration, bar, dateTime } from '../components/format.js';
import { reviewSummary, nextReview } from '../../engine/review.js';

function list(items) {
  return `<ul>${items.map((i) => `<li>${tx(i)}</li>`).join('')}</ul>`;
}

export function synthesisCard(app, law, r) {
  const prog = progression(r);
  const rows = law.axes.map((ax) => {
    const g = prog[ax.id];
    if (!g) return '';
    const sign = g.delta > 0 ? '+' : '';
    return `<li><span class="lbl">${tx(ax.label)}</span>
      <span class="ba">${g.before} → <b>${g.after}</b> <em class="${g.delta >= 0 ? 'up' : 'down'}">(${sign}${g.delta})</em></span>
      ${bar(g.after, ax.target)}</li>`;
  }).join('');
  const s = r.bilan.synthesis || {};
  const q = (k) => `<div class="syn"><h4>${t(`synth.${k}`)}</h4><p>${esc(s[k] || '—')}</p></div>`;
  return `<section class="card synthesis">
    <h2>${t('synth.title')}</h2>
    <ul class="scores">${rows}</ul>
    ${q('retained')}${q('command')}${q('vulnerability')}
  </section>`;
}

export async function renderLaw(app, id, el) {
  const law = await app.law(id);
  if (!law) { el.innerHTML = `<p class="flash warn">${t('law.noContent')}</p>`; return; }
  const p = app.progress;
  const phase = lawPhase(p, id, app.order);
  const r = getRecord(p, id);

  let cta = '';
  if (phase === 'locked') cta = `<p class="flash">${t('law.locked')}</p>`;
  else if (phase === 'available') {
    const def = p.settings.rhythmHours || 48;
    cta = `<form class="card start" id="start">
      <h3>${t('law.chooseRhythm')}</h3>
      <div class="choices">${RHYTHMS.map((h) => `<label class="radio"><input type="radio" name="rh" value="${h}" ${h === def ? 'checked' : ''}> ${t(`rhythm.${h}`)}</label>`).join('')}</div>
      <p class="muted small">${t('law.rhythmNote')}</p>
      <button class="btn primary" type="submit">${t('law.start')}</button>
    </form>`;
  } else if (phase === 'diagnostic') cta = `<a class="btn primary" href="#/law/${id}/diagnostic">${t('law.continueDiag')}</a>`;
  else if (phase === 'practice') cta = `<a class="btn primary" href="#/law/${id}/practice">${t('law.goPractice')}</a>`;
  else if (phase === 'waiting') {
    const missing = [];
    if (r.elapsedMs < requiredMs(r)) missing.push(t('law.waitTime', { t: duration(remainingMs(r)) }));
    if (journalDates(r).size < MIN_JOURNAL_DATES) missing.push(t('law.waitJournal', { n: journalDates(r).size, m: MIN_JOURNAL_DATES }));
    cta = `<div class="card"><p>${t('law.waiting')}</p><ul>${missing.map((m) => `<li>${m}</li>`).join('')}</ul>
      <a class="btn" href="#/law/${id}/practice">${t('law.goPractice')}</a></div>`;
  }
  const done = (phase === 'done' || phase === 'waiting') && r && r.bilan ? synthesisCard(app, law, r) : '';
  let reviews = '';
  if (r && r.bilan && r.bilan.completedAt != null) {
    const nx = nextReview(r);
    const now = app.now();
    const rows = reviewSummary(r).map((s) => {
      let st;
      if (s.passedAt != null) st = t('law.reviewPassed', { b: s.best });
      else if (nx && nx.stage === s.stage) {
        if (nx.dueAt <= now) st = `${t('law.reviewDueNow')} <a class="btn" href="#/review/${id}">${t('review.go')}</a>`;
        else st = s.attempts ? t('law.reviewRetry', { d: dateTime(nx.dueAt), b: s.best }) : t('law.reviewPlanned', { d: dateTime(nx.dueAt) });
      } else st = t('carnet.notYet');
      return `<li><b>${t('review.stage', { s: s.stage })}</b> — ${st}</li>`;
    }).join('');
    reviews = `<section class="card"><h2>${t('law.reviews')}</h2><ul>${rows}</ul></section>`;
  }

  el.innerHTML = `
    <article class="law">
      <p class="eyebrow">${t('law.number', { n: law.number })} · <span class="phase phase-${phase}">${t(`phase.${phase}`)}</span></p>
      <h1>${tx(law.title)}</h1>
      <p class="en muted" lang="en">${esc(law.title.en)}</p>
      ${law.ethics.mode === 'sensitive' ? `<p class="badge-sensitive">${t('law.sensitive')}</p>` : ''}
      ${cta}
      ${done}
      ${reviews}
      <section class="card"><h2>${t('law.core')}</h2><p>${tx(law.summary.core)}</p></section>
      <div class="two">
        <section class="card apply"><h2>${t('law.apply')}</h2><p>${tx(law.apply)}</p></section>
        <section class="card defend"><h2>${t('law.defend')}</h2><p>${tx(law.defend)}</p></section>
      </div>
      <section class="card"><h2>${t('law.transgressions')}</h2>${list(law.summary.transgressions)}</section>
      <section class="card"><h2>${t('law.vigilance')}</h2>${list(law.summary.vigilance)}</section>
      <section class="card"><h2>${t('law.ethics')}</h2><p>${tx(law.ethics.note)}</p></section>
      <section class="card dilemma">
        <h2>${t('law.dilemma')}</h2>
        <p>${tx(law.dilemma.situation)}</p>
        <p class="q"><b>${tx(law.dilemma.question)}</b></p>
        <details><summary>${t('law.dilemmaGuidance')}</summary><p>${tx(law.dilemma.guidance)}</p></details>
      </section>
      <section class="card"><h2>${t('law.axes')}</h2>
        <ul class="axes">${law.axes.map((a) => `<li><b>${a.id}</b> ${tx(a.label)} <span class="muted small">(${t('law.target')} ${a.target[0]}–${a.target[1]})</span></li>`).join('')}</ul>
      </section>
      <section class="card"><h2>${t('law.glossary')}</h2>
        <table class="gloss"><thead><tr><th>FR</th><th>RU</th><th>EN</th></tr></thead><tbody>
        ${law.glossary.map((g) => `<tr><td lang="fr">${esc(g.fr)}</td><td lang="ru">${esc(g.ru)}</td><td lang="en">${esc(g.en || '')}</td></tr>`).join('')}
        </tbody></table>
      </section>
    </article>`;

  const form = el.querySelector('#start');
  if (form) form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const h = Number(new FormData(form).get('rh'));
    app.heartbeat();
    startLaw(p, id, h, app.now(), app.order);
    await app.save();
    app.go(`#/law/${id}/diagnostic`);
  });
  document.title = `${tt('law.number', { n: law.number })} · Pouvoir 48`;
}
