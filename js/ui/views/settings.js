import { t, tx } from '../../i18n/lang.js';
import { RHYTHMS, createProgress } from '../../engine/cycle.js';
import { serialize, parseBackup, mergeClockOnRestore, download } from '../../store/backup.js';
import { backend } from '../../store/db.js';
import { dateTime, duration } from '../components/format.js';

export async function renderSettings(app, el) {
  const p = app.progress;
  const be = await backend();
  const anomalies = p.clock.anomalies.slice().reverse().map((a) => `<li>${tx(dateTime(a.at))} · ${t(`anomaly.${a.type}`)} · ${tx(duration(a.amountMs))}</li>`).join('');
  el.innerHTML = `
    <h1>${t('settings.title')}</h1>
    <section class="card">
      <h2>${t('settings.rhythm')}</h2>
      <div class="choices">${RHYTHMS.map((h) => `<label class="radio"><input type="radio" name="rh" value="${h}" ${p.settings.rhythmHours === h ? 'checked' : ''}> ${t(`rhythm.${h}`)}</label>`).join('')}</div>
      <p class="muted small">${t('settings.rhythmNote')}</p>
    </section>
    <section class="card">
      <h2>${t('settings.backup')}</h2>
      <p class="muted small">${t('settings.backupNote')}</p>
      <button class="btn" id="export">${t('settings.export')}</button>
      <label class="btn">${t('settings.import')}<input type="file" id="import" accept="application/json,.json" hidden></label>
      <p class="muted small">${t('settings.storage', { b: be })}</p>
      <p><a class="btn" href="#/carnet">${t('dash.carnetGo')}</a></p>
    </section>
    <section class="card">
      <h2>${t('settings.clock')}</h2>
      ${anomalies ? `<ul class="small">${anomalies}</ul>` : `<p class="muted">${t('settings.noAnomaly')}</p>`}
    </section>
    <section class="card">
      <h2>${t('settings.about')}</h2>
      <p class="small">${t('settings.aboutText')}</p>
      <p><a href="tests/cyrillic.html">${t('settings.cyrTest')}</a></p>
    </section>
    <section class="card danger">
      <h2>${t('settings.reset')}</h2>
      <p class="small">${t('settings.resetNote')}</p>
      <button class="btn warn" id="reset">${t('settings.resetBtn')}</button>
    </section>`;

  el.querySelectorAll('input[name=rh]').forEach((i) => i.addEventListener('change', async () => {
    p.settings.rhythmHours = Number(i.value); await app.save();
  }));
  el.querySelector('#export').addEventListener('click', () => {
    const d = new Date().toISOString().slice(0, 10);
    download(`pouvoir48-sauvegarde-${d}.json`, serialize(p, Date.now()));
  });
  el.querySelector('#import').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const restored = mergeClockOnRestore(parseBackup(await f.text()), p);
      if (!confirm(app.ui['settings.importConfirm'][p.settings.lang === 'ru' ? 'ru' : 'fr'])) return;
      app.progress = restored;
      app.heartbeat();
      await app.save();
      app.flash.push({ kind: 'ok', key: 'settings.imported' });
    } catch {
      app.flash.push({ kind: 'warn', key: 'settings.importError' });
    }
    app.render();
  });
  el.querySelector('#reset').addEventListener('click', async () => {
    if (!confirm(app.ui['settings.resetConfirm'][p.settings.lang === 'ru' ? 'ru' : 'fr'])) return;
    const fresh = createProgress(Date.now());
    fresh.settings.lang = p.settings.lang;
    // On conserve l'horloge pour qu'une remise à zéro ne serve pas à effacer une fraude.
    fresh.clock = p.clock;
    app.progress = fresh;
    await app.save();
    app.go('#/');
  });
}
