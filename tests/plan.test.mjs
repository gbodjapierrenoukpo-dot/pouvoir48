import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generatePlan, needs, actionValue, replacementFor, LEVELS } from '../js/engine/plan.js';

const load = (n) => JSON.parse(readFileSync(new URL(`../content/laws/law-0${n}.json`, import.meta.url)));
const laws = [load(1), load(3), load(4)];

test('besoins : déficit, excès, zone', () => {
  const axes = [{ id: 'DIS', target: [60, 85] }, { id: 'MAI', target: [60, 90] }, { id: 'HIE', target: [60, 90] }];
  const n = needs({ DIS: 40, MAI: 95, HIE: 70 }, axes);
  assert.deepEqual(n.DIS, { dir: 'low', gap: 20 });
  assert.deepEqual(n.MAI, { dir: 'high', gap: 5 });
  assert.deepEqual(n.HIE, { dir: 'ok', gap: 0 });
});

test("une action qui pousse dans le mauvais sens n'est jamais choisie", () => {
  const nd = { DIS: { dir: 'high', gap: 10 } };
  assert.ok(actionValue({ targets: [{ axis: 'DIS', when: 'low' }] }, nd) < -100);
});

for (const law of laws) {
  test(`${law.id} : un plan = 3 actions, une par niveau, au moins 2 axes, déterministe`, () => {
    const byId = Object.fromEntries(law.actions.map((a) => [a.id, a]));
    const profiles = [
      Object.fromEntries(law.axes.map((a) => [a.id, 20])),
      Object.fromEntries(law.axes.map((a) => [a.id, 99])),
      Object.fromEntries(law.axes.map((a) => [a.id, 75])),
      Object.fromEntries(law.axes.map((a, i) => [a.id, i % 2 ? 10 : 98])),
    ];
    for (const s of profiles) {
      const plan = generatePlan(law, s);
      assert.equal(plan.length, 3);
      assert.deepEqual(plan.map((id) => byId[id].level), LEVELS);
      assert.ok(new Set(plan.flatMap((id) => byId[id].targets.map((t) => t.axis))).size >= 2, `axes trop peu variés: ${plan}`);
      assert.deepEqual(generatePlan(law, s), plan, 'déterministe');
      const nd = needs(s, law.axes);
      for (const id of plan) assert.ok(actionValue(byId[id], nd) > -100, `${id} va à contre-sens pour ${JSON.stringify(s)}`);
    }
  });

  test(`${law.id} : l'axe le plus faible est ciblé par le plan`, () => {
    for (const weak of law.axes) {
      const s = Object.fromEntries(law.axes.map((a) => [a.id, a.id === weak.id ? 5 : 75]));
      const plan = generatePlan(law, s);
      const hit = plan.some((id) => law.actions.find((a) => a.id === id).targets.some((t) => t.axis === weak.id && t.when === 'low'));
      assert.ok(hit, `${weak.id} faible mais non ciblé: ${plan}`);
    }
  });

  test(`${law.id} : remplacement d'une action impossible`, () => {
    const s = Object.fromEntries(law.axes.map((a) => [a.id, 30]));
    const plan = generatePlan(law, s);
    const used = new Set(plan);
    const rep = replacementFor(law, s, plan[1], used);
    assert.ok(rep && !used.has(rep));
    assert.equal(law.actions.find((a) => a.id === rep).level, 'try');
    // Banque épuisée → null
    const all = new Set(law.actions.map((a) => a.id));
    assert.equal(replacementFor(law, s, plan[1], all), null);
  });
}
