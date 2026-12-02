// Affichage du cyrillique : vérifications statiques (le contrôle visuel se fait avec tests/cyrillic.html).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const css = readFileSync(new URL('css/app.css', root), 'utf8');
const html = readFileSync(new URL('index.html', root), 'utf8');

test('la pile de polices déclare une police couvrant le cyrillique et des replis système', () => {
  assert.match(css, /unicode-range:[^;]*U\+0400-04FF/);
  assert.match(css, /--font:\s*"PT Sans",[^;]*(Segoe UI|Roboto)/);
});

test('document en UTF-8', () => {
  assert.match(html, /<meta charset="utf-8">/i);
});

test('fichiers JSON en UTF-8 sans BOM, cyrillique bien encodé', () => {
  const files = ['content/ui.json', 'content/axes.json', 'content/index.json',
    ...readdirSync(new URL('content/laws/', root)).map((f) => `content/laws/${f}`)];
  for (const f of files) {
    const buf = readFileSync(new URL(f, root));
    assert.notDeepEqual([...buf.subarray(0, 3)], [0xef, 0xbb, 0xbf], `${f} : BOM`);
    const txt = buf.toString('utf8');
    assert.ok(!txt.includes('�'), `${f} : caractère de remplacement`);
    assert.ok(!/Ð[\u0080-¿]/.test(txt), `${f} : cyrillique mal décodé (mojibake)`);
  }
});

test('police PT Sans : fichiers TrueType présents, licence OFL jointe', () => {
  for (const f of ['Regular', 'Bold', 'Italic']) {
    const p = new URL(`assets/fonts/PT_Sans-Web-${f}.ttf`, root);
    assert.ok(existsSync(p), `PT_Sans-Web-${f}.ttf manquant`);
    const sig = readFileSync(p).subarray(0, 4);
    assert.ok(sig.equals(Buffer.from([0, 1, 0, 0])), `PT_Sans-Web-${f}.ttf : signature TrueType attendue`);
  }
  assert.ok(existsSync(new URL('assets/fonts/OFL.txt', root)), 'OFL.txt manquant');
});
