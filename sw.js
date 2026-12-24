// Makes the app work at the range without a signal. Everything the app loads is kept
// after the first use. The body model is kept separately, by src/pose.js.
//
// The files of one version belong together, so they are never mixed: a visitor gets the
// kept set until a new set has arrived as a whole. The stamp below names the set. It is
// written by scripts/update.mjs, and a test fails when it does not fit the files.

const CACHE = 'c-swing-43f3f9769f';
const LIBRARY = 'c-swing-mediapipe-0.10.35'; // big and rarely changed, so it outlives an update of the app

const SHELL = [
  './', 'styles.css', 'manifest.webmanifest', 'fonts/archivo.woff2', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'src/app.js', 'src/pose.js', 'src/record.js', 'src/sample.js', 'src/store.js', 'src/track.js', 'src/video.js',
  'src/coach/body.js', 'src/coach/causes.js', 'src/coach/faults.js', 'src/coach/marks.js', 'src/coach/match.js', 'src/coach/measured.js', 'src/coach/metrics.js', 'src/coach/plan.js', 'src/coach/progress.js', 'src/coach/pros.js', 'src/coach/triage.js', 'src/coach/watch.js',
  'src/engine/geometry.js', 'src/engine/landmarks.js', 'src/engine/measure.js', 'src/engine/phases.js', 'src/engine/quality.js', 'src/engine/read.js', 'src/engine/view.js',
  'src/sim/draw.js', 'src/sim/golfer.js', 'src/sim/goose.js', 'src/sim/shapes.js', 'src/sim/solid.js',
  'src/ui/about.js', 'src/ui/chart.js', 'src/ui/compare.js', 'src/ui/dom.js', 'src/ui/guide.js', 'src/ui/home.js', 'src/ui/paint.js', 'src/ui/parts.js', 'src/ui/practice.js', 'src/ui/progress.js', 'src/ui/report.js', 'src/ui/scene.js', 'src/ui/sheet.js', 'src/ui/stage.js', 'src/ui/trouble.js', 'src/ui/words.js', 'src/ui/working.js',
];

self.addEventListener('install', (event) => {
  // Straight from the server, never from the browser's own cache, which may be older.
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((file) => new Request(file, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((n) => n.startsWith('c-swing-') && n !== CACHE && n !== LIBRARY).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const { request } = event, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  event.respondWith(answer(request, url, event));
});

async function answer(request, url, event) {
  const cache = await caches.open(url.pathname.includes('/vendor/') ? LIBRARY : CACHE);
  const kept = await cache.match(request, { ignoreSearch: true });
  if (kept) return kept;
  const fresh = await fetch(request).catch(() => null);
  if (fresh?.ok) event.waitUntil(cache.put(request, fresh.clone()).catch(() => {}));
  return fresh ?? ((request.mode === 'navigate' && await cache.match('./')) || Response.error());
}
