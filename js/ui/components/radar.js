// Radar SVG des axes de profil (sans bibliothèque).
import { txt, esc } from '../../i18n/lang.js';

export function radar(axesDict, profile, { size = 300 } = {}) {
  const ids = Object.keys(axesDict);
  const n = ids.length;
  const c = size / 2;
  const R = size / 2 - 58;
  const pt = (i, r) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return [c + r * Math.cos(a), c + r * Math.sin(a)];
  };
  const rings = [25, 50, 75, 100].map((p) => {
    const pts = ids.map((_, i) => pt(i, (R * p) / 100).join(',')).join(' ');
    return `<polygon points="${pts}" class="ring"/>`;
  }).join('');
  const spokes = ids.map((_, i) => { const [x, y] = pt(i, R); return `<line x1="${c}" y1="${c}" x2="${x}" y2="${y}" class="spoke"/>`; }).join('');
  const known = ids.filter((id) => profile[id] != null);
  const shape = known.length >= 3
    ? `<polygon class="shape" points="${ids.map((id, i) => pt(i, (R * (profile[id] || 0)) / 100).join(',')).join(' ')}"/>`
    : '';
  const dots = known.map((id) => { const [x, y] = pt(ids.indexOf(id), (R * profile[id]) / 100); return `<circle cx="${x}" cy="${y}" r="3.5" class="dot"/>`; }).join('');
  const labels = ids.map((id, i) => {
    const [x, y] = pt(i, R + 16);
    const anchor = Math.abs(x - c) < 8 ? 'middle' : x > c ? 'start' : 'end';
    const v = profile[id] == null ? '' : ` ${profile[id]}`;
    return `<text x="${x}" y="${y}" text-anchor="${anchor}" dominant-baseline="middle" class="${profile[id] == null ? 'muted' : ''}">${esc(id)}${v}</text>`;
  }).join('');
  const title = ids.map((id) => `${id} : ${txt(axesDict[id])}`).join(' · ');
  return `<svg class="radar" viewBox="0 0 ${size} ${size}" role="img" aria-label="${esc(title)}">${rings}${spokes}${shape}${dots}${labels}</svg>`;
}
