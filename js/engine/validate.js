// Validation du contenu bilingue (partagée entre le navigateur et l'outil en ligne de commande).

export const AXES = ['LEC', 'MAI', 'DIS', 'HIE', 'REP', 'DEF', 'AUD', 'STR', 'COH'];
export const CONTEXTS = ['superieur', 'section', 'commandement', 'instructeur', 'equipe', 'promotions', 'international', 'rumeurs', 'consignes', 'internat'];
export const LENGTH_RATIO = 1.4;
export const MIN_LEN_FOR_RATIO = 20;
const CYR = /[Ѐ-ӿ]/;

function isText(v) {
  return v && typeof v === 'object' && !Array.isArray(v) && 'fr' in v && 'ru' in v;
}

/** Parcourt tout objet {fr, ru} : complétude, alphabet, cohérence des longueurs. */
export function checkBilingual(node, path, report) {
  if (Array.isArray(node)) {
    node.forEach((v, i) => checkBilingual(v, `${path}[${i}]`, report));
    return;
  }
  if (!node || typeof node !== 'object') return;
  if (isText(node)) {
    const fr = typeof node.fr === 'string' ? node.fr.trim() : '';
    const ru = typeof node.ru === 'string' ? node.ru.trim() : '';
    if (!fr) report.errors.push(`${path}.fr : vide`);
    if (!ru) report.errors.push(`${path}.ru : vide`);
    if (fr && ru) {
      if (fr === ru) report.errors.push(`${path} : texte identique en FR et en RU`);
      if (!CYR.test(ru)) report.errors.push(`${path}.ru : aucun caractère cyrillique`);
      if (CYR.test(fr)) report.errors.push(`${path}.fr : contient du cyrillique`);
      const a = fr.length; const b = ru.length;
      const short = Math.min(a, b); const long = Math.max(a, b);
      // Les titres officiels des lois sont cités tels quels : pas de contrôle de longueur.
      // Idem pour le glossaire : ce sont des termes isolés, pas des phrases.
      const officialTitle = /(^|\.)title$/.test(path) || path.startsWith('index.titles') || path.includes('.glossary[');
      if (!officialTitle && short >= MIN_LEN_FOR_RATIO && long / short > LENGTH_RATIO) {
        report.warnings.push(`${path} : longueurs FR ${a} / RU ${b} (écart ${Math.round((long / short - 1) * 100)} %)`);
      }
    }
  }
  for (const [k, v] of Object.entries(node)) {
    if (isText(node) && (k === 'fr' || k === 'ru' || k === 'en')) continue;
    checkBilingual(v, `${path}.${k}`, report);
  }
}

function req(obj, keys, path, report) {
  for (const k of keys) if (obj == null || obj[k] == null) report.errors.push(`${path}.${k} : manquant`);
}

function checkWeights(w, path, report) {
  if (!w) return;
  for (const [k, v] of Object.entries(w)) {
    if (!AXES.includes(k)) report.errors.push(`${path} : axe inconnu ${k}`);
    if (!Number.isInteger(v) || v < -3 || v > 3) report.errors.push(`${path}.${k} : poids hors de [-3, 3]`);
  }
}

function checkOptions(opts, path, report, { needWeights, min = 2, max = 5 }) {
  if (!Array.isArray(opts) || opts.length < min || opts.length > max) {
    report.errors.push(`${path} : ${min} à ${max} options attendues`);
    return;
  }
  const ids = new Set();
  opts.forEach((o, i) => {
    const p = `${path}[${i}]`;
    req(o, ['id', 'text', 'feedback'], p, report);
    if (ids.has(o.id)) report.errors.push(`${p} : identifiant en double ${o.id}`);
    ids.add(o.id);
    if (needWeights) {
      if (!o.weights) report.errors.push(`${p}.weights : manquant`);
      checkWeights(o.weights, `${p}.weights`, report);
    }
  });
}

export function checkItem(item, path, report, lawAxes) {
  req(item, ['id', 'type', 'context'], path, report);
  if (item.context && !CONTEXTS.includes(item.context)) report.errors.push(`${path}.context : inconnu (${item.context})`);
  const usedAxes = new Set();
  const collect = (w) => w && Object.keys(w).forEach((k) => usedAxes.add(k));
  switch (item.type) {
    case 'choice':
      req(item, ['prompt', 'options'], path, report);
      checkOptions(item.options, `${path}.options`, report, { needWeights: true, min: 3 });
      (item.options || []).forEach((o) => collect(o.weights));
      if (item.timeLimitSec != null) {
        if (!Number.isInteger(item.timeLimitSec) || item.timeLimitSec < 5 || item.timeLimitSec > 60) report.errors.push(`${path}.timeLimitSec : 5 à 60 s`);
        if (!item.timeoutWeights) report.errors.push(`${path}.timeoutWeights : requis pour un item chronométré`);
        checkWeights(item.timeoutWeights, `${path}.timeoutWeights`, report);
      }
      break;
    case 'branching': {
      req(item, ['start', 'nodes'], path, report);
      const nodes = item.nodes || {};
      if (!nodes[item.start]) report.errors.push(`${path}.start : nœud absent`);
      const reached = new Set();
      const walk = (id) => {
        if (reached.has(id) || !nodes[id]) return;
        reached.add(id);
        (nodes[id].options || []).forEach((o) => { if (o.next) walk(o.next); });
      };
      walk(item.start);
      for (const [id, n] of Object.entries(nodes)) {
        const p = `${path}.nodes.${id}`;
        req(n, ['prompt', 'options'], p, report);
        checkOptions(n.options, `${p}.options`, report, { needWeights: true, max: 4 });
        (n.options || []).forEach((o) => {
          collect(o.weights);
          if (o.next && !nodes[o.next]) report.errors.push(`${p} : next vers un nœud absent (${o.next})`);
        });
        if (!reached.has(id)) report.errors.push(`${p} : nœud inaccessible`);
      }
      break;
    }
    case 'spot':
      req(item, ['prompt', 'options', 'weightsCorrect', 'weightsWrong'], path, report);
      checkOptions(item.options, `${path}.options`, report, { needWeights: false, min: 3 });
      if ((item.options || []).filter((o) => o.correct === true).length !== 1) report.errors.push(`${path} : exactement une bonne réponse attendue`);
      checkWeights(item.weightsCorrect, `${path}.weightsCorrect`, report);
      checkWeights(item.weightsWrong, `${path}.weightsWrong`, report);
      collect(item.weightsCorrect); collect(item.weightsWrong);
      break;
    case 'rank': {
      req(item, ['prompt', 'options', 'idealOrder', 'weights'], path, report);
      checkOptions(item.options, `${path}.options`, report, { needWeights: false, min: 3, max: 4 });
      const ids = (item.options || []).map((o) => o.id).sort().join();
      if ((item.idealOrder || []).slice().sort().join() !== ids) report.errors.push(`${path}.idealOrder : doit contenir toutes les options`);
      checkWeights(item.weights, `${path}.weights`, report);
      collect(item.weights);
      break;
    }
    default:
      report.errors.push(`${path}.type : format inconnu (${item.type})`);
  }
  if (lawAxes) for (const a of usedAxes) if (!lawAxes.includes(a)) report.errors.push(`${path} : axe ${a} hors des axes de la loi`);
}

function checkQuiz(q, path, report, lawAxes, { min, max }) {
  if (!q || !Array.isArray(q.items)) { report.errors.push(`${path}.items : manquant`); return; }
  if (q.items.length < min || q.items.length > max) report.errors.push(`${path}.items : ${min} à ${max} items attendus (${q.items.length})`);
  const types = new Set(q.items.map((i) => i.type));
  if (max > 3 && types.size < 3) report.errors.push(`${path} : au moins 3 formats différents attendus`);
  q.items.forEach((it, i) => checkItem(it, `${path}.items[${i}]`, report, lawAxes));
}

export function validateLaw(law, file = 'law') {
  const report = { errors: [], warnings: [] };
  const P = file;
  req(law, ['schemaVersion', 'id', 'number', 'title', 'ethics', 'summary', 'apply', 'defend', 'axes', 'diagnostic', 'actions', 'bilan', 'review', 'dilemma', 'glossary'], P, report);
  if (report.errors.length) return report;
  if (law.id !== `law-${String(law.number).padStart(2, '0')}`) report.errors.push(`${P}.id : ne correspond pas au numéro`);
  if (!law.title.en) report.errors.push(`${P}.title.en : manquant`);
  if (!['direct', 'sensitive'].includes(law.ethics.mode)) report.errors.push(`${P}.ethics.mode : direct ou sensitive`);
  if ((law.summary.transgressions || []).length < 2) report.errors.push(`${P}.summary.transgressions : au moins 2`);
  if ((law.summary.vigilance || []).length < 2) report.errors.push(`${P}.summary.vigilance : au moins 2`);

  if (law.axes.length < 3 || law.axes.length > 4) report.errors.push(`${P}.axes : 3 à 4 axes`);
  const lawAxes = law.axes.map((a) => a.id);
  law.axes.forEach((a, i) => {
    const p = `${P}.axes[${i}]`;
    req(a, ['id', 'label', 'low', 'high', 'target'], p, report);
    if (!AXES.includes(a.id)) report.errors.push(`${p}.id : axe inconnu`);
    const t = a.target || [];
    if (t.length !== 2 || !(t[0] >= 0 && t[1] <= 100 && t[0] < t[1])) report.errors.push(`${p}.target : [min, max] dans 0..100`);
  });
  if (new Set(lawAxes).size !== lawAxes.length) report.errors.push(`${P}.axes : axe en double`);

  checkQuiz(law.diagnostic, `${P}.diagnostic`, report, lawAxes, { min: 6, max: 8 });
  checkQuiz(law.bilan, `${P}.bilan`, report, lawAxes, { min: 6, max: 8 });
  checkQuiz(law.review, `${P}.review`, report, lawAxes, { min: 3, max: 3 });
  const diagIds = new Set(law.diagnostic.items.map((i) => i.id));
  for (const it of [...law.bilan.items, ...law.review.items]) if (diagIds.has(it.id)) report.errors.push(`${P} : item ${it.id} réutilisé hors du diagnostic`);
  const sa = law.bilan.selfAssessment || [];
  if (sa.length < 3 || sa.length > 4) report.errors.push(`${P}.bilan.selfAssessment : 3 à 4 questions`);
  sa.forEach((q, i) => { if (!lawAxes.includes(q.axis)) report.errors.push(`${P}.bilan.selfAssessment[${i}].axis : hors des axes de la loi`); });

  const ids = new Set();
  const perLevel = { observe: 0, try: 0, own: 0 };
  law.actions.forEach((a, i) => {
    const p = `${P}.actions[${i}]`;
    req(a, ['id', 'level', 'durationMin', 'targets', 'title', 'context', 'steps', 'safety', 'success'], p, report);
    if (ids.has(a.id)) report.errors.push(`${p}.id : en double`);
    ids.add(a.id);
    if (!(a.level in perLevel)) report.errors.push(`${p}.level : observe, try ou own`); else perLevel[a.level]++;
    if (!Number.isInteger(a.durationMin) || a.durationMin < 1 || a.durationMin > 15) report.errors.push(`${p}.durationMin : 1 à 15 min`);
    (a.targets || []).forEach((t, j) => {
      if (!lawAxes.includes(t.axis)) report.errors.push(`${p}.targets[${j}].axis : hors des axes de la loi`);
      if (!['low', 'high', 'any'].includes(t.when)) report.errors.push(`${p}.targets[${j}].when : low, high ou any`);
    });
  });
  for (const [lv, n] of Object.entries(perLevel)) if (n < 3) report.errors.push(`${P}.actions : au moins 3 actions de niveau ${lv} (${n})`);
  // Chaque axe doit pouvoir être renforcé à chaque niveau (sinon le plan ne peut pas répondre au profil).
  for (const ax of lawAxes) {
    for (const lv of Object.keys(perLevel)) {
      const ok = law.actions.some((a) => a.level === lv && a.targets.some((t) => t.axis === ax && t.when !== 'high'));
      if (!ok) report.warnings.push(`${P}.actions : aucune action « ${lv} » ne renforce l'axe ${ax}`);
    }
  }
  // Chaque niveau doit aussi servir un profil en excès (aucune cible « low »).
  for (const lv of Object.keys(perLevel)) {
    if (!law.actions.some((a) => a.level === lv && a.targets.every((t) => t.when !== 'low'))) {
      report.warnings.push(`${P}.actions : aucune action « ${lv} » pour un profil en excès (cibles high/any)`);
    }
  }
  req(law.dilemma, ['situation', 'question', 'guidance'], `${P}.dilemma`, report);
  if ((law.glossary || []).length < 5) report.errors.push(`${P}.glossary : au moins 5 entrées`);

  checkBilingual(law, P, report);
  return report;
}

/** Valide un dictionnaire { clé: {fr, ru} } (interface, axes). */
export function validateDict(dict, file) {
  const report = { errors: [], warnings: [] };
  checkBilingual(dict, file, report);
  return report;
}
