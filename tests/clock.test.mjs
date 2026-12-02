import test from 'node:test';
import assert from 'node:assert/strict';
import { createClockState, observe, ROLLBACK_TOLERANCE_MS } from '../js/engine/clock.js';

const H = 3600e3;
const T0 = Date.UTC(2026, 11, 1, 8, 0);

test('crédite le temps écoulé entre deux ouvertures', () => {
  const c = createClockState(T0);
  const r = observe(c, T0 + 10 * H);
  assert.equal(r.creditMs, 10 * H);
  assert.equal(r.debtMs, 0);
  assert.equal(r.event, null);
});

test('une petite correction NTP en arrière est tolérée', () => {
  const c = createClockState(T0);
  const r = observe(c, T0 - ROLLBACK_TOLERANCE_MS + 1000);
  assert.equal(r.event, null);
  assert.equal(r.creditMs, 0);
});

test('détecte un retour en arrière et calcule la dette', () => {
  const c = createClockState(T0);
  observe(c, T0 + 50 * H); // l'élève avance l'horloge appli fermée : crédité de confiance
  const r = observe(c, T0 + 2 * H); // retour à l'heure réelle
  assert.equal(r.event.type, 'rollback');
  assert.equal(r.debtMs, 48 * H);
  assert.equal(c.maxSeen, T0 + 2 * H);
  assert.equal(c.anomalies.length, 1);
});

test('saut en avant pendant la session : seul le temps monotone est crédité', () => {
  const c = createClockState(T0);
  const s = {};
  observe(c, T0, s, 1000);
  const r = observe(c, T0 + 48 * H, s, 1000 + 60e3); // 1 min réelle, 48 h murales
  assert.equal(r.event.type, 'forward-jump');
  assert.equal(r.creditMs, 60e3);
  assert.ok(c.uncreditedAhead > 47 * H);
});

test("un saut déjà neutralisé n'est pas pénalisé deux fois au retour", () => {
  const c = createClockState(T0);
  const s = {};
  observe(c, T0, s, 0);
  observe(c, T0 + 48 * H, s, 60e3); // saut détecté, non crédité
  const back = observe(c, T0 + 2 * 60e3); // nouvelle session, heure réelle
  assert.equal(back.event.type, 'rollback');
  assert.ok(back.debtMs < 60e3, `dette inattendue: ${back.debtMs}`);
});
