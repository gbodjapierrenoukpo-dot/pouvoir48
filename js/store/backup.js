// Sauvegarde et restauration de la progression par fichier JSON.

import { PROGRESS_VERSION } from '../engine/cycle.js';

export function serialize(progress, now) {
  return JSON.stringify({ app: 'pouvoir48', exportedAt: now, progress }, null, 2);
}

/** Vérifie et extrait une progression depuis le texte d'un fichier de sauvegarde. */
export function parseBackup(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('invalid-json'); }
  const p = data && data.app === 'pouvoir48' ? data.progress : null;
  if (!p || p.version !== PROGRESS_VERSION || !p.clock || !p.laws || !p.settings) throw new Error('invalid-backup');
  return p;
}

/**
 * Fusion d'horloge à la restauration : on garde le plus grand maximum vu, pour qu'une
 * vieille sauvegarde ne serve pas à effacer une détection de retour d'horloge.
 */
export function mergeClockOnRestore(restored, current) {
  if (current && current.clock) {
    restored.clock.maxSeen = Math.max(restored.clock.maxSeen, current.clock.maxSeen);
    restored.clock.lastWall = Math.max(restored.clock.lastWall, current.clock.lastWall);
  }
  return restored;
}

export function download(filename, text, type = 'application/json') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
