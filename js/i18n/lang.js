// Bascule FR / RU / côte à côte. La langue n'est qu'un réglage d'affichage :
// changer de langue ne touche jamais à la progression.

export const MODES = ['fr', 'ru', 'both'];
let mode = 'fr';
let ui = {};

export function setUi(dict) { ui = dict; }
export function setMode(m) { if (MODES.includes(m)) mode = m; }
export function getMode() { return mode; }

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Remplace {k} ; une variable peut elle-même être bilingue {fr, ru}. */
function fill(s, vars, lang) {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (_, k) => {
    if (!(k in vars)) return `{${k}}`;
    const v = vars[k];
    return v && typeof v === 'object' ? v[lang] : v;
  });
}

const one = () => (mode === 'ru' ? 'ru' : 'fr');

/** Texte bilingue {fr, ru} → HTML selon le mode (échappé). */
export function tx(obj, vars) {
  if (obj == null) return '';
  if (typeof obj === 'string') return esc(fill(obj, vars, one()));
  if (mode === 'both') {
    return `<span class="bi"><span class="bi-fr" lang="fr">${esc(fill(obj.fr, vars, 'fr'))}</span>`
      + `<span class="bi-ru" lang="ru">${esc(fill(obj.ru, vars, 'ru'))}</span></span>`;
  }
  return `<span lang="${mode}">${esc(fill(obj[mode], vars, mode))}</span>`;
}

/** Texte brut (pour attributs, titres de page) : en mode côte à côte, « FR · RU ». */
export function txt(obj, vars) {
  if (obj == null) return '';
  if (typeof obj === 'string') return fill(obj, vars, one());
  return mode === 'both' ? `${fill(obj.fr, vars, 'fr')} · ${fill(obj.ru, vars, 'ru')}` : fill(obj[mode], vars, mode);
}

/** Chaîne d'interface sous forme {fr, ru} (pour composer des variables bilingues). */
export function uiText(key, vars) {
  const v = ui[key];
  if (!v) return { fr: key, ru: key };
  return { fr: fill(v.fr, vars, 'fr'), ru: fill(v.ru, vars, 'ru') };
}

/** Chaîne d'interface. */
export function t(key, vars) {
  const v = ui[key];
  if (!v) return esc(key);
  return tx(v, vars);
}

export function tt(key, vars) {
  const v = ui[key];
  return v ? txt(v, vars) : key;
}
