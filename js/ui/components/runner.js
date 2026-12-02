// Déroulé générique d'une suite d'items (révision, examen), pour les quatre formats.
// L'état vit dans `state` (persisté par l'appelant via save()) : un rechargement ou une
// bascule de langue reprend au même endroit.
//   feedback: true  → retour après chaque réponse (révision)
//   feedback: false → on enchaîne sans retour (examen), corrigé à la fin

import { t, tx, esc } from '../../i18n/lang.js';

export const CTX_ICON = { superieur: '★', section: '◆', commandement: '▲', instructeur: '✎', equipe: '●', promotions: '⚑', international: '◎', rumeurs: '≈', consignes: '☰', internat: '⌂' };

export function newRunState() {
  return { i: 0, answers: {}, fb: null, branch: null, rank: [], deadline: null };
}

/**
 * @param {object} o
 * @param {HTMLElement} o.el
 * @param {object[]} o.items
 * @param {object} o.state       voir newRunState()
 * @param {boolean} o.feedback
 * @param {() => string} o.head  HTML affiché au-dessus de l'item
 * @param {() => Promise} o.save
 * @param {() => Promise} o.onDone  appelé après la dernière réponse
 * @returns {() => void} arrêt (minuteries)
 */
export function runItems({ el, items, state: d, feedback, head, save, onDone }) {
  let timer = null;
  let stopped = false;
  const stop = () => { stopped = true; if (timer) { clearInterval(timer); timer = null; } };
  const rerender = () => { if (timer) { clearInterval(timer); timer = null; } if (!stopped) draw(); };

  function opts(list, attr = 'data-opt') {
    return `<div class="opts">${list.map((o) => `<button class="btn opt" ${attr}="${esc(o.id)}">${tx(o.text)}</button>`).join('')}</div>`;
  }

  function feedbackPanel(item) {
    const f = d.fb;
    const cls = f.correct === true ? 'ok' : f.correct === false ? 'ko' : '';
    const verdict = f.correct === true ? `<p class="verdict ok">${t('quiz.spotOk')}</p>` : f.correct === false ? `<p class="verdict ko">${t('quiz.spotKo')}</p>` : '';
    const timeout = f.timeout ? `<p class="verdict ko">${t('quiz.timeout')}</p>` : '';
    let ideal = '';
    if (f.rankIdeal) {
      ideal = `<p><b>${t('quiz.rankIdeal')}</b></p><ol class="ranked">${item.idealOrder.map((oid) => {
        const o = item.options.find((x) => x.id === oid);
        return `<li>${tx(o.text)}<br><span class="muted small">${tx(o.feedback)}</span></li>`;
      }).join('')}</ol>`;
    }
    return `<div class="feedback ${cls}">${timeout}${verdict}${(f.texts || []).map((x) => `<p>${tx(x)}</p>`).join('')}${ideal}</div>
      <button class="btn primary" id="next">${t('quiz.next')}</button>`;
  }

  function drawItem() {
    const item = items[d.i];
    const ctx = `<p class="ctx">${CTX_ICON[item.context] || ''} ${t(`ctx.${item.context}`)}</p>`;
    const kind = `<span class="fmt">${t(`fmt.${item.type}${item.timeLimitSec ? 'Timed' : ''}`)}</span>`;
    if (d.fb) return `${ctx}${kind}${feedbackPanel(item)}`;
    if (item.type === 'choice') {
      let tm = '';
      if (item.timeLimitSec) {
        if (!d.deadline) { d.deadline = Date.now() + item.timeLimitSec * 1000; save(); }
        tm = '<div class="timer"><span id="tbar"></span></div><p class="muted small" id="tleft"></p>';
      }
      return `${ctx}${kind}<h2 class="prompt">${tx(item.prompt)}</h2>${tm}${opts(item.options)}`;
    }
    if (item.type === 'spot') return `${ctx}${kind}<h2 class="prompt">${tx(item.prompt)}</h2><p class="muted">${t('quiz.spotAsk')}</p>${opts(item.options)}`;
    if (item.type === 'branching') {
      if (!d.branch) d.branch = { node: item.start, path: [] };
      const node = item.nodes[d.branch.node];
      return `${ctx}${kind}<h2 class="prompt">${tx(node.prompt)}</h2>${opts(node.options)}`;
    }
    if (item.type === 'rank') {
      const left = item.options.filter((o) => !d.rank.includes(o.id));
      const chosen = d.rank.map((oid, k) => `<li><b>${k + 1}.</b> ${tx(item.options.find((o) => o.id === oid).text)}</li>`).join('');
      return `${ctx}${kind}<h2 class="prompt">${tx(item.prompt)}</h2>
        <p class="muted">${t('quiz.rankAsk')}</p>
        ${chosen ? `<ol class="ranked">${chosen}</ol>` : ''}
        ${left.length ? opts(left, 'data-rank') : `<button class="btn primary" id="rankok">${t('quiz.validate')}</button>`}
        ${d.rank.length ? `<button class="btn ghost" id="rankreset">${t('quiz.reset')}</button>` : ''}`;
    }
    return '';
  }

  async function advance() {
    d.fb = null; d.rank = []; d.branch = null; d.deadline = null; d.i++;
    await save();
    if (d.i >= items.length) { stop(); await onDone(); } else rerender();
  }

  /** Enregistre la réponse d'un item (non ramifié), puis retour ou passage à la suite. */
  async function answer(ans, fb) {
    d.answers[items[d.i].id] = ans;
    d.deadline = null;
    if (feedback) { d.fb = fb; await save(); rerender(); } else await advance();
  }

  async function branchChoice(oid) {
    const item = items[d.i];
    const node = item.nodes[d.branch.node];
    const o = node.options.find((x) => x.id === oid);
    d.branch.path.push({ node: d.branch.node, optionId: oid });
    if (feedback) { d.fb = { texts: [o.feedback] }; await save(); rerender(); return; }
    if (o.next) { d.branch.node = o.next; await save(); rerender(); return; }
    d.answers[item.id] = { path: d.branch.path };
    await advance();
  }

  async function next() {
    const item = items[d.i];
    if (item.type === 'branching' && d.branch) {
      const last = d.branch.path[d.branch.path.length - 1];
      const opt = item.nodes[last.node].options.find((o) => o.id === last.optionId);
      if (opt.next) { d.branch.node = opt.next; d.fb = null; await save(); rerender(); return; }
      d.answers[item.id] = { path: d.branch.path };
    }
    await advance();
  }

  function draw() {
    el.innerHTML = `<section class="quiz card">${head()}${drawItem()}</section>`;
    bind();
  }

  function bind() {
    const item = items[d.i];
    el.querySelectorAll('[data-opt]').forEach((b) => b.addEventListener('click', () => {
      const oid = b.dataset.opt;
      if (item.type === 'branching') { branchChoice(oid); return; }
      const o = item.options.find((x) => x.id === oid);
      if (item.type === 'spot') {
        answer({ optionId: oid }, { correct: !!o.correct, texts: [o.feedback, ...(o.correct ? [] : [item.options.find((x) => x.correct).feedback])] });
      } else answer({ optionId: oid }, { texts: [o.feedback] });
    }));
    el.querySelectorAll('[data-rank]').forEach((b) => b.addEventListener('click', async () => {
      d.rank.push(b.dataset.rank); await save(); rerender();
    }));
    const rr = el.querySelector('#rankreset');
    if (rr) rr.addEventListener('click', async () => { d.rank = []; await save(); rerender(); });
    const rok = el.querySelector('#rankok');
    if (rok) rok.addEventListener('click', () => answer({ order: d.rank.slice() }, { rankIdeal: true, texts: [] }));
    const nx = el.querySelector('#next');
    if (nx) nx.addEventListener('click', next);
    if (item && item.type === 'choice' && item.timeLimitSec && !d.fb) {
      const tbar = el.querySelector('#tbar');
      const tleft = el.querySelector('#tleft');
      const total = item.timeLimitSec * 1000;
      const upd = () => {
        const left = d.deadline - Date.now();
        if (left <= 0) { clearInterval(timer); timer = null; answer({ optionId: null }, { timeout: true, texts: [] }); return; }
        tbar.style.width = `${(100 * left) / total}%`;
        tleft.textContent = `${Math.ceil(left / 1000)} s`;
      };
      upd();
      timer = setInterval(upd, 250);
    }
  }

  if (d.i >= items.length) { onDone(); return stop; }
  draw();
  window.addEventListener('hashchange', stop, { once: true });
  return stop;
}
