// Génération du plan d'action : 3 actions (observer, essayer, assumer) choisies dans la
// banque de la loi selon l'écart entre les scores du diagnostic et la zone cible de chaque axe.
// Déterministe : à scores égaux, l'ordre alphabétique des identifiants tranche.

export const LEVELS = ['observe', 'try', 'own'];
const NEVER = -1000;

/** Besoin par axe : direction (low = déficit, high = excès, ok) et ampleur de l'écart. */
export function needs(scores, axes) {
  const out = {};
  for (const ax of axes) {
    const s = scores[ax.id];
    const [lo, hi] = ax.target;
    if (s == null) out[ax.id] = { dir: 'ok', gap: 0 };
    else if (s < lo) out[ax.id] = { dir: 'low', gap: lo - s };
    else if (s > hi) out[ax.id] = { dir: 'high', gap: s - hi };
    else out[ax.id] = { dir: 'ok', gap: 0 };
  }
  return out;
}

/** Valeur d'une action pour un profil donné. Une action qui pousse dans le mauvais sens est exclue. */
export function actionValue(action, nd) {
  let v = 0;
  for (const t of action.targets) {
    const n = nd[t.axis];
    if (!n) continue;
    if (n.dir === 'ok') v += t.when === 'any' ? 4 : 1;
    else if (t.when === n.dir) v += 10 + n.gap;
    else if (t.when === 'any') v += 5 + n.gap / 2;
    else return NEVER; // ex. action « parle moins » pour un élève déjà trop silencieux
  }
  return v;
}

/** Axes travaillés par une action (toutes ses cibles). */
export function actionAxes(action) {
  return action.targets.map((t) => t.axis);
}

function rank(cands, nd, covered) {
  return cands
    .map((a) => ({ a, v: actionValue(a, nd) - (actionAxes(a).every((x) => covered.has(x)) ? 3 : 0) }))
    .filter((x) => x.v > NEVER / 2)
    .sort((x, y) => (y.v - x.v) || (x.a.id < y.a.id ? -1 : 1));
}

/**
 * @param {object} law  contenu de la loi (axes, actions)
 * @param {object} scores  scores du diagnostic
 * @param {Set<string>} [exclude]  actions à ne pas proposer
 * @returns {string[]}  identifiants [observe, try, own]
 */
export function generatePlan(law, scores, exclude = new Set()) {
  const nd = needs(scores, law.axes);
  const covered = new Set();
  const picked = [];
  LEVELS.forEach((level, i) => {
    const cands = law.actions.filter((a) => a.level === level && !exclude.has(a.id));
    let ranked = rank(cands, nd, covered);
    // Dernière action : garantir au moins deux axes différents dans le plan.
    if (i === LEVELS.length - 1 && covered.size === 1) {
      const other = ranked.filter((x) => actionAxes(x.a).some((ax) => !covered.has(ax)));
      if (other.length) ranked = other;
    }
    // Repli (banque incomplète) : on préfère encore une action neutre à une action à contre-sens.
    if (!ranked.length) ranked = cands.map((a) => ({ a, v: 0 })).sort((x, y) => (x.a.id < y.a.id ? -1 : 1));
    if (!ranked.length) throw new Error(`aucune action de niveau ${level}`);
    const best = ranked[0].a;
    picked.push(best.id);
    actionAxes(best).forEach((ax) => covered.add(ax));
  });
  return picked;
}

/** Remplaçant d'une action marquée impossible : même niveau, jamais déjà utilisée. */
export function replacementFor(law, scores, actionId, usedIds) {
  const old = law.actions.find((a) => a.id === actionId);
  if (!old) throw new Error('action inconnue');
  const nd = needs(scores, law.axes);
  const cands = law.actions.filter((a) => a.level === old.level && !usedIds.has(a.id));
  const ranked = rank(cands, nd, new Set());
  return ranked.length ? ranked[0].a.id : null;
}
