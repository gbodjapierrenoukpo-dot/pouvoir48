// Déroulé d'un quiz (diagnostic ou bilan) : un item à la fois, retour immédiat,
// brouillon enregistré à chaque réponse (une bascule de langue ou un rechargement ne perd rien).

import { t, tx, esc } from '../../i18n/lang.js';
import { getRecord, completeDiagnostic, completeBilan, canOpenBilan, lawPhase } from '../../engine/cycle.js';
import { scoreQuiz } from '../../engine/scoring.js';
import { generatePlan } from '../../engine/plan.js';

const CTX_ICON = { superieur: '★', section: '◆', commandement: '▲', instructeur: '✎', equipe: '●', promotions: '⚑', international: '◎', rumeurs: '≈', consignes: '☰', internat: '⌂' };

function newDraft(kind) {
  return { kind, i: 0, stage: 'items', answers: {}, fb: null, branch: null, rank: [], deadline: null, self: {}, synthesis: {} };
}

export async function renderQuiz(app, id, kind, el) {
  const law = await app.law(id);
  const p = app.progress;
  const r = getRecord(p, id);
  const phase = lawPhase(p, id, app.order);
  if (kind === 'diagnostic' && phase !== 'diagnostic') { app.go(`#/law/${id}`); return; }
  if (kind === 'bilan' && (phase !== 'practice' || !canOpenBilan(r))) { app.go(`#/law/${id}/practice`); return; }
  if (!r.draft || r.draft.kind !== kind) r.draft = newDraft(kind);
  const d = r.draft;
  const items = law[kind].items;
  let timer = null;

  const save = () => app.save();
  const rerender = () => { if (timer) clearInterval(timer); draw(); };

  function head() {
    const total = items.length;
    const pos = d.stage === 'items' ? d.i + 1 : total;
    return `<p class="eyebrow">${t(`quiz.${kind}`)} · ${tx(law.title)}</p>
      <div class="progress"><span style="width:${(100 * (pos - (d.stage === 'items' && !d.fb ? 1 : 0))) / total}%"></span></div>
      <p class="muted small">${t('quiz.step', { i: Math.min(pos, total), n: total })}</p>`;
  }

  function optionButtons(opts, attr = 'data-opt') {
    return `<div class="opts">${opts.map((o) => `<button class="btn opt" ${attr}="${esc(o.id)}">${tx(o.text)}</button>`).join('')}</div>`;
  }

  function feedbackPanel() {
    const f = d.fb;
    const cls = f.correct === true ? 'ok' : f.correct === false ? 'ko' : '';
    const verdict = f.correct === true ? `<p class="verdict ok">${t('quiz.spotOk')}</p>` : f.correct === false ? `<p class="verdict ko">${t('quiz.spotKo')}</p>` : '';
    const timeout = f.timeout ? `<p class="verdict ko">${t('quiz.timeout')}</p>` : '';
    let ideal = '';
    if (f.rankIdeal) {
      const item = items[d.i];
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
    const kindLabel = `<span class="fmt">${t(`fmt.${item.type}${item.timeLimitSec ? 'Timed' : ''}`)}</span>`;
    if (d.fb) return `${ctx}${kindLabel}${feedbackPanel()}`;
    if (item.type === 'choice') {
      let tm = '';
      if (item.timeLimitSec) {
        if (!d.deadline) { d.deadline = Date.now() + item.timeLimitSec * 1000; save(); }
        tm = `<div class="timer"><span id="tbar"></span></div><p class="muted small" id="tleft"></p>`;
      }
      return `${ctx}${kindLabel}<h2 class="prompt">${tx(item.prompt)}</h2>${tm}${optionButtons(item.options)}`;
    }
    if (item.type === 'spot') return `${ctx}${kindLabel}<h2 class="prompt">${tx(item.prompt)}</h2><p class="muted">${t('quiz.spotAsk')}</p>${optionButtons(item.options)}`;
    if (item.type === 'branching') {
      if (!d.branch) d.branch = { node: item.start, path: [] };
      const node = item.nodes[d.branch.node];
      return `${ctx}${kindLabel}<h2 class="prompt">${tx(node.prompt)}</h2>${optionButtons(node.options)}`;
    }
    if (item.type === 'rank') {
      const left = item.options.filter((o) => !d.rank.includes(o.id));
      const chosen = d.rank.map((oid, k) => `<li><b>${k + 1}.</b> ${tx(item.options.find((o) => o.id === oid).text)}</li>`).join('');
      return `${ctx}${kindLabel}<h2 class="prompt">${tx(item.prompt)}</h2>
        <p class="muted">${t('quiz.rankAsk')}</p>
        ${chosen ? `<ol class="ranked">${chosen}</ol>` : ''}
        ${left.length ? optionButtons(left, 'data-rank') : `<button class="btn primary" id="rankok">${t('quiz.validate')}</button>`}
        ${d.rank.length ? `<button class="btn ghost" id="rankreset">${t('quiz.reset')}</button>` : ''}`;
    }
    return '';
  }

  function drawSelf() {
    const qs = law.bilan.selfAssessment;
    return `<h2>${t('quiz.selfTitle')}</h2><p class="muted">${t('quiz.selfHelp')}</p>
      <form id="self">${qs.map((q) => `<fieldset class="scale"><legend>${tx(q.prompt)}</legend>
        ${[1, 2, 3, 4, 5].map((v) => `<label><input type="radio" name="${esc(q.id)}" value="${v}" ${Number(d.self[q.id]) === v ? 'checked' : ''} required><span>${v}</span></label>`).join('')}
      </fieldset>`).join('')}
      <p class="muted small">${t('quiz.scaleLegend')}</p>
      <button class="btn primary" type="submit">${t('quiz.next')}</button></form>`;
  }

  function drawSynth() {
    const f = (k) => `<label class="field"><span>${t(`synth.${k}`)}</span><textarea name="${k}" rows="3" required>${esc(d.synthesis[k] || '')}</textarea></label>`;
    return `<h2>${t('synth.title')}</h2><p class="muted">${t('synth.help')}</p>
      <form id="synth">${f('retained')}${f('command')}${f('vulnerability')}
      <button class="btn primary" type="submit">${t('quiz.finishBilan')}</button></form>`;
  }

  async function finishItems() {
    const scores = scoreQuiz(items, d.answers, law.axes.map((a) => a.id));
    if (kind === 'diagnostic') {
      const plan = generatePlan(law, scores);
      app.heartbeat();
      completeDiagnostic(p, id, { answers: d.answers, scores, plan }, app.now());
      await save();
      app.flash.push({ kind: 'ok', key: 'quiz.diagDone' });
      app.go(`#/law/${id}/practice`);
    } else {
      d.stage = 'self'; d.scores = scores; await save(); rerender();
    }
  }

  async function answer(ans, fb) {
    const item = items[d.i];
    if (item.type === 'branching') {
      // l'item n'est terminé qu'en fin de branche
    } else {
      d.answers[item.id] = ans;
    }
    d.fb = fb;
    d.deadline = null;
    await save();
    rerender();
  }

  async function next() {
    const item = items[d.i];
    if (item.type === 'branching' && d.branch) {
      const last = d.branch.path[d.branch.path.length - 1];
      const opt = item.nodes[last.node].options.find((o) => o.id === last.optionId);
      if (opt.next) { d.branch.node = opt.next; d.fb = null; await save(); rerender(); return; }
      d.answers[item.id] = { path: d.branch.path };
      d.branch = null;
    }
    d.fb = null; d.rank = []; d.i++;
    await save();
    if (d.i >= items.length) await finishItems(); else rerender();
  }

  function draw() {
    let body;
    if (d.stage === 'self') body = drawSelf();
    else if (d.stage === 'synth') body = drawSynth();
    else body = drawItem();
    el.innerHTML = `<section class="quiz card">${head()}${body}</section>`;
    bind();
  }

  function bind() {
    const item = items[d.i];
    el.querySelectorAll('[data-opt]').forEach((b) => b.addEventListener('click', () => {
      const oid = b.dataset.opt;
      if (item.type === 'branching') {
        const node = item.nodes[d.branch.node];
        const o = node.options.find((x) => x.id === oid);
        d.branch.path.push({ node: d.branch.node, optionId: oid });
        answer(null, { texts: [o.feedback] });
      } else if (item.type === 'spot') {
        const o = item.options.find((x) => x.id === oid);
        answer({ optionId: oid }, { correct: !!o.correct, texts: [o.feedback, ...(o.correct ? [] : [item.options.find((x) => x.correct).feedback])] });
      } else {
        const o = item.options.find((x) => x.id === oid);
        answer({ optionId: oid }, { texts: [o.feedback] });
      }
    }));
    el.querySelectorAll('[data-rank]').forEach((b) => b.addEventListener('click', async () => {
      d.rank.push(b.dataset.rank); await save(); rerender();
    }));
    const rr = el.querySelector('#rankreset');
    if (rr) rr.addEventListener('click', async () => { d.rank = []; await save(); rerender(); });
    const rok = el.querySelector('#rankok');
    if (rok) rok.addEventListener('click', () => {
      answer({ order: d.rank.slice() }, { rankIdeal: true, texts: [] });
    });
    const nx = el.querySelector('#next');
    if (nx) nx.addEventListener('click', next);
    if (item && item.type === 'choice' && item.timeLimitSec && !d.fb && d.stage === 'items') {
      const tbar = el.querySelector('#tbar');
      const tleft = el.querySelector('#tleft');
      const total = item.timeLimitSec * 1000;
      const upd = () => {
        const left = d.deadline - Date.now();
        if (left <= 0) {
          clearInterval(timer); timer = null;
          answer({ optionId: null }, { timeout: true, texts: [] });
          return;
        }
        tbar.style.width = `${(100 * left) / total}%`;
        tleft.textContent = `${Math.ceil(left / 1000)} s`;
      };
      upd();
      timer = setInterval(upd, 250);
    }
    const self = el.querySelector('#self');
    if (self) self.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(self);
      law.bilan.selfAssessment.forEach((q) => { d.self[q.id] = Number(fd.get(q.id)); });
      d.stage = 'synth'; await save(); rerender();
    });
    const syn = el.querySelector('#synth');
    if (syn) {
      syn.addEventListener('input', () => {
        const fd = new FormData(syn);
        ['retained', 'command', 'vulnerability'].forEach((k) => { d.synthesis[k] = String(fd.get(k) || ''); });
        save();
      });
      syn.addEventListener('submit', async (e) => {
        e.preventDefault();
        app.heartbeat();
        completeBilan(p, id, { answers: d.answers, scores: d.scores, self: { ...d.self }, synthesis: { ...d.synthesis } }, app.now());
        await save();
        app.flash.push({ kind: 'ok', key: 'quiz.bilanDone' });
        app.go(`#/law/${id}`);
      });
    }
  }

  window.addEventListener('hashchange', () => { if (timer) clearInterval(timer); }, { once: true });
  draw();
}
