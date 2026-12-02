// Service worker : tout est mis en cache à l'installation, l'appli fonctionne ensuite sans réseau.
// Changer VERSION à chaque livraison de contenu pour forcer la mise à jour.
const VERSION = 'p48-v0.5.1';

const PRECACHE = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'css/print.css',
  'assets/icons/icon.svg',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'js/main.js',
  'js/i18n/lang.js',
  'js/store/db.js',
  'js/store/backup.js',
  'js/engine/clock.js',
  'js/engine/cycle.js',
  'js/engine/scoring.js',
  'js/engine/plan.js',
  'js/engine/validate.js',
  'js/engine/review.js',
  'js/engine/exam.js',
  'js/export/report.js',
  'js/ui/components/format.js',
  'js/ui/components/radar.js',
  'js/ui/components/runner.js',
  'js/ui/views/dashboard.js',
  'js/ui/views/law.js',
  'js/ui/views/quiz.js',
  'js/ui/views/practice.js',
  'js/ui/views/settings.js',
  'js/ui/views/review.js',
  'js/ui/views/exam.js',
  'js/ui/views/carnet.js',
  'content/ui.json',
  'content/axes.json',
  'content/index.json',
  'tests/cyrillic.html',
];
// Polices : mises en cache si elles existent (repli silencieux sur les polices système sinon).
const OPTIONAL = ['assets/fonts/PT_Sans-Web-Regular.ttf', 'assets/fonts/PT_Sans-Web-Bold.ttf', 'assets/fonts/PT_Sans-Web-Italic.ttf'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(PRECACHE);
    // Les lois listées dans l'index sont ajoutées automatiquement.
    const index = await (await fetch('content/index.json', { cache: 'no-store' })).json();
    await cache.addAll(index.laws.filter((l) => l.file).map((l) => `content/${l.file}`));
    await Promise.all(OPTIONAL.map((u) => cache.add(u).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // Cache d'abord (hors ligne garanti), puis rafraîchissement en arrière-plan quand le réseau
  // répond : la version suivante est servie à la prochaine ouverture.
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const cached = await cache.match(req, { ignoreSearch: true });
    const network = fetch(req).then((res) => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    }).catch(() => null);
    if (cached) { event.waitUntil(network); return cached; }
    const res = await network;
    if (res) return res;
    if (req.mode === 'navigate') return cache.match('index.html');
    return new Response('', { status: 504, statusText: 'hors ligne' });
  })());
});
