// Scores 0–100 par axe à partir des réponses, pour les quatre formats d'items.
// Les bornes (min/max possibles) sont calculées uniquement sur ce que l'élève a
// réellement rencontré (dans un scénario ramifié : la seule branche parcourue).

function bump(acc, axis, got, min, max) {
  const a = acc[axis] || (acc[axis] = { got: 0, min: 0, max: 0 });
  a.got += got; a.min += min; a.max += max;
}

function axesOf(objs) {
  const s = new Set();
  for (const o of objs) if (o) for (const k of Object.keys(o)) s.add(k);
  return s;
}

/** Contribution d'un choix parmi des options pondérées (choice, nœud de branching). */
function scoreChoice(acc, options, chosenId, timeoutWeights) {
  const pool = options.map((o) => o.weights || {});
  if (timeoutWeights) pool.push(timeoutWeights);
  const chosen = chosenId == null
    ? (timeoutWeights || null)
    : (options.find((o) => o.id === chosenId) || {}).weights;
  if (chosenId != null && !options.some((o) => o.id === chosenId)) throw new Error(`option inconnue: ${chosenId}`);
  for (const axis of axesOf(pool)) {
    const vals = pool.map((w) => w[axis] || 0);
    const got = chosen ? (chosen[axis] || 0) : Math.min(...vals);
    bump(acc, axis, got, Math.min(...vals), Math.max(...vals));
  }
}

/** Proximité 0..1 entre un ordre donné et l'ordre idéal (distance de Spearman normalisée). */
export function rankCloseness(order, ideal) {
  const n = ideal.length;
  if (order.length !== n || new Set(order).size !== n || !order.every((id) => ideal.includes(id))) {
    throw new Error('classement incomplet');
  }
  let d = 0;
  order.forEach((id, i) => { d += Math.abs(i - ideal.indexOf(id)); });
  const maxD = Math.floor((n * n) / 2);
  return 1 - d / maxD;
}

/**
 * @param {object[]} items  items du quiz (diagnostic, bilan, révision…)
 * @param {object} answers  { [itemId]: réponse } selon le format :
 *   choice    : { optionId }  (optionId null = temps écoulé)
 *   branching : { path: [{ node, optionId }] }
 *   spot      : { optionId }
 *   rank      : { order: [ids] }
 * @param {string[]} [axes]  axes à retourner (ceux de la loi)
 * @returns {{[axis:string]: number|null}}
 */
export function scoreQuiz(items, answers, axes) {
  const acc = {};
  for (const item of items) {
    const ans = answers[item.id];
    if (!ans) continue;
    switch (item.type) {
      case 'choice':
        scoreChoice(acc, item.options, ans.optionId, item.timeLimitSec ? item.timeoutWeights : null);
        break;
      case 'branching': {
        let node = item.start;
        for (const step of ans.path || []) {
          if (step.node !== node) throw new Error(`chemin incohérent dans ${item.id}`);
          const n = item.nodes[node];
          scoreChoice(acc, n.options, step.optionId, null);
          const opt = n.options.find((o) => o.id === step.optionId);
          node = opt.next || null;
          if (!node) break;
        }
        break;
      }
      case 'spot': {
        const opt = item.options.find((o) => o.id === ans.optionId);
        if (!opt) throw new Error(`option inconnue: ${ans.optionId}`);
        const pool = [item.weightsCorrect, item.weightsWrong];
        const chosen = opt.correct ? item.weightsCorrect : item.weightsWrong;
        for (const axis of axesOf(pool)) {
          const vals = pool.map((w) => w[axis] || 0);
          bump(acc, axis, chosen[axis] || 0, Math.min(...vals), Math.max(...vals));
        }
        break;
      }
      case 'rank': {
        const c = rankCloseness(ans.order, item.idealOrder);
        for (const [axis, w] of Object.entries(item.weights)) {
          bump(acc, axis, w * c, Math.min(0, w), Math.max(0, w));
        }
        break;
      }
      default:
        throw new Error(`format inconnu: ${item.type}`);
    }
  }
  const keys = axes || Object.keys(acc);
  const out = {};
  for (const k of keys) {
    const a = acc[k];
    out[k] = !a || a.max === a.min ? null : Math.round(((a.got - a.min) / (a.max - a.min)) * 100);
  }
  return out;
}

/** Score « connaissance » d'un micro-quiz (révision, examen) : part de bonnes réponses 0..100. */
export function correctness(items, answers) {
  let ok = 0; let n = 0;
  for (const item of items) {
    const ans = answers[item.id];
    if (!ans) continue;
    n++;
    if (item.type === 'spot') { if ((item.options.find((o) => o.id === ans.optionId) || {}).correct) ok++; }
    else if (item.type === 'rank') ok += rankCloseness(ans.order, item.idealOrder);
    else {
      const s = scoreQuiz([item], { [item.id]: ans });
      const vals = Object.values(s).filter((v) => v != null);
      ok += vals.length ? vals.reduce((x, y) => x + y, 0) / vals.length / 100 : 0;
    }
  }
  return n ? Math.round((ok / n) * 100) : null;
}
