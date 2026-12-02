// Horloge de confiance : détecte les retours en arrière et les sauts en avant.
// Logique pure, sans DOM : l'heure est toujours injectée (testable sous Node).

export const ROLLBACK_TOLERANCE_MS = 5 * 60 * 1000; // corrections NTP normales
export const FORWARD_JUMP_TOLERANCE_MS = 2 * 60 * 1000; // dérive mur/monotone tolérée
export const MAX_ANOMALIES = 50;

export function createClockState(now) {
  return { maxSeen: now, lastWall: now, uncreditedAhead: 0, anomalies: [] };
}

/**
 * Observe l'heure murale.
 * @param {object} clock  état persistant { maxSeen, lastWall, uncreditedAhead, anomalies }
 * @param {number} wallNow  Date.now()
 * @param {object} [session]  mémoire de la session en cours { lastPerf, lastWall } (non persistée)
 * @param {number} [perfNow]  performance.now() (horloge monotone de la session)
 * @returns {{ creditMs:number, debtMs:number, event:null|object }}
 *   creditMs : temps réellement écoulé à créditer à la loi active
 *   debtMs   : temps frauduleux déjà crédité à retirer (retour d'horloge)
 */
export function observe(clock, wallNow, session, perfNow) {
  let creditMs = 0;
  let debtMs = 0;
  let event = null;

  if (wallNow < clock.maxSeen - ROLLBACK_TOLERANCE_MS) {
    // Retour en arrière : tout ce qui a été crédité au-delà de "maintenant" était faux,
    // sauf la part d'un saut en avant déjà détecté et jamais créditée.
    const amount = clock.maxSeen - wallNow;
    const forgiven = Math.min(amount, clock.uncreditedAhead);
    clock.uncreditedAhead -= forgiven;
    debtMs = amount - forgiven;
    event = { type: 'rollback', at: wallNow, amountMs: amount, debtMs };
    clock.maxSeen = wallNow;
    clock.lastWall = wallNow;
  } else {
    const wallDelta = Math.max(0, wallNow - clock.lastWall);
    const samesession = session && typeof perfNow === 'number' && typeof session.lastPerf === 'number';
    if (samesession) {
      const perfDelta = Math.max(0, perfNow - session.lastPerf);
      const skew = wallDelta - perfDelta;
      if (skew > FORWARD_JUMP_TOLERANCE_MS) {
        // Saut en avant pendant que l'appli est ouverte : on ne crédite que le temps monotone.
        creditMs = perfDelta;
        clock.uncreditedAhead += skew;
        event = { type: 'forward-jump', at: wallNow, amountMs: skew };
      } else {
        creditMs = wallDelta;
      }
    } else {
      // Appli fermée entre deux observations : on fait confiance à l'horloge,
      // une fraude sera rattrapée au retour à l'heure réelle (rollback).
      creditMs = wallDelta;
    }
    clock.lastWall = Math.max(clock.lastWall, wallNow);
    clock.maxSeen = Math.max(clock.maxSeen, wallNow);
  }

  if (session && typeof perfNow === 'number') {
    session.lastPerf = perfNow;
  }
  if (event) {
    clock.anomalies.push(event);
    if (clock.anomalies.length > MAX_ANOMALIES) clock.anomalies.splice(0, clock.anomalies.length - MAX_ANOMALIES);
  }
  return { creditMs, debtMs, event };
}

/** Date locale AAAA-MM-JJ (pour les journaux du soir et la série). */
export function localDate(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
