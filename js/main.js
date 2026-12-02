// Démarrage, état global, routeur à hash, battement d'horloge.

import * as db from './store/db.js';
import { createProgress, tick } from './engine/cycle.js';
import { setUi, setMode, getMode, t, tt, MODES } from './i18n/lang.js';
import { renderDashboard } from './ui/views/dashboard.js';
import { renderLaw } from './ui/views/law.js';
import { renderQuiz } from './ui/views/quiz.js';
import { renderPractice } from './ui/views/practice.js';
import { renderSettings } from './ui/views/settings.js';
import { renderReview } from './ui/views/review.js';
import { renderExam } from './ui/views/exam.js';
import { renderCarnet } from './ui/views/carnet.js';
import { dropFutureAttempts } from './engine/review.js';

const TICK_MS = 60 * 1000;

const app = {
  progress: null,
  ui: {}, axes: {}, index: null, order: [], laws: {},
  session: {}, flash: [],
  now: () => Date.now(),
  async save() { await db.set('progress', app.progress); },
  async law(id) {
    if (!app.laws[id]) {
      const meta = app.index.laws.find((l) => l.id === id);
      if (!meta || !meta.file) return null;
      app.laws[id] = await (await fetch(`content/${meta.file}`)).json();
    }
    return app.laws[id];
  },
  meta(id) { return app.index.laws.find((l) => l.id === id); },
  go(hash) { if (location.hash === hash) render(); else location.hash = hash; },
  render: () => render(),
  heartbeat: () => heartbeat(),
};

async function loadJson(p) {
  const r = await fetch(p);
  if (!r.ok) throw new Error(`${p}: ${r.status}`);
  return r.json();
}

function heartbeat() {
  const ev = tick(app.progress, Date.now(), app.session, performance.now(), app.order);
  if (ev && ev.type === 'rollback') {
    app.flash.push({ kind: 'warn', key: 'clock.rollback' });
    dropFutureAttempts(app.progress, Date.now());
  }
  if (ev && ev.type === 'forward-jump') app.flash.push({ kind: 'warn', key: 'clock.forward' });
  app.save();
  return ev;
}

function header() {
  const m = getMode();
  const btn = (k, label) => `<button class="lang ${m === k ? 'on' : ''}" data-lang="${k}" aria-pressed="${m === k}">${label}</button>`;
  return `<header class="top">
    <a class="brand" href="#/">Pouvoir 48</a>
    <nav class="langs" aria-label="${tt('nav.language')}">${btn('fr', 'FR')}${btn('ru', 'RU')}${btn('both', 'FR+RU')}</nav>
    <a class="gear" href="#/settings" aria-label="${tt('nav.settings')}">⚙</a>
  </header>`;
}

function flashes() {
  const out = app.flash.map((f) => `<div class="flash ${f.kind}" role="status">${t(f.key)}</div>`).join('');
  app.flash = [];
  return out;
}

async function render() {
  const root = document.getElementById('app');
  const [, view, id, sub] = (location.hash || '#/').replace(/^#\/?/, '#/').split('/');
  const shell = (body) => `${header()}<main id="main">${flashes()}${body}</main>`;
  root.innerHTML = shell('<div id="view"></div>');
  const el = document.getElementById('view');
  try {
    if (view === 'law' && id && sub === 'diagnostic') await renderQuiz(app, id, 'diagnostic', el);
    else if (view === 'law' && id && sub === 'bilan') await renderQuiz(app, id, 'bilan', el);
    else if (view === 'law' && id && sub === 'practice') await renderPractice(app, id, el);
    else if (view === 'law' && id) await renderLaw(app, id, el);
    else if (view === 'review' && id) await renderReview(app, id, el);
    else if (view === 'exam') await renderExam(app, id, el);
    else if (view === 'carnet') await renderCarnet(app, el);
    else if (view === 'settings') await renderSettings(app, el);
    else await renderDashboard(app, el);
  } catch (e) {
    console.error(e);
    el.innerHTML = `<div class="flash warn">${t('error.generic')}<br><code>${String(e.message)}</code></div>`;
  }
  document.documentElement.lang = getMode() === 'ru' ? 'ru' : 'fr';
  root.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', async () => {
    app.progress.settings.lang = b.dataset.lang;
    setMode(b.dataset.lang);
    await app.save();
    render();
  }));
  window.scrollTo(0, 0);
}

async function boot() {
  const [ui, axes, index] = await Promise.all([
    loadJson('content/ui.json'), loadJson('content/axes.json'), loadJson('content/index.json'),
  ]);
  app.ui = ui; app.axes = axes; app.index = index;
  app.order = index.laws.filter((l) => l.file).map((l) => l.id);
  setUi(ui);
  app.progress = (await db.get('progress')) || createProgress(Date.now());
  setMode(MODES.includes(app.progress.settings.lang) ? app.progress.settings.lang : 'fr');
  heartbeat();
  window.addEventListener('hashchange', render);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { heartbeat(); render(); } });
  setInterval(() => {
    heartbeat();
    document.querySelectorAll('[data-live]').forEach((n) => n.dispatchEvent(new Event('tick')));
  }, TICK_MS);
  await render();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW', e));
  }
}

window.__app = app; // inspection / débogage
boot().catch((e) => {
  document.getElementById('app').innerHTML = `<p class="flash warn">Erreur de démarrage / Ошибка запуска : ${e.message}</p>`;
});
