import { uiText } from '../../i18n/lang.js';

/** Durée bilingue { fr: "47 h 12 min", ru: "47 ч 12 мин" } — à passer en variable de t()/tx(). */
export function duration(ms) {
  const totalMin = Math.max(0, Math.ceil(ms / 60000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  const d = Math.floor(h / 24);
  if (d >= 2) return uiText('fmt.dh', { d, h: h % 24 });
  return uiText('fmt.hm', { h, m });
}

/** Date et heure bilingues, au format local de chaque langue. */
export function dateTime(ms) {
  const o = { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' };
  const d = new Date(ms);
  return { fr: d.toLocaleString('fr-FR', o), ru: d.toLocaleString('ru-RU', o) };
}

export function bar(value, target) {
  const v = value == null ? 0 : value;
  const zone = target ? `<span class="zone" style="left:${target[0]}%;width:${target[1] - target[0]}%"></span>` : '';
  return `<span class="bar">${zone}<span class="fill" style="width:${v}%"></span></span><b class="num">${value == null ? '—' : v}</b>`;
}
