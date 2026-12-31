// Service worker template (WP-029, ADR-002, ADR-011, D-428). vite.config.ts fills the placeholders at build time and
// writes dist/sw.js. It precaches the app shell only: the files of this build. It never stores journal data: requests
// that are not the shell's own files (every backend request) are not intercepted, so they never reach a cache.
// It makes no request of its own besides the precache of the shell files at install.
const VERSION = '__REPS_VERSION__';
const SCOPE = '__REPS_SCOPE__';
const SHELL = '__REPS_SHELL__';
const PRECACHE = __REPS_PRECACHE__;
const CACHE = `reps-shell-${VERSION}`;
const SHELL_FILES = new Set(PRECACHE);
// The presentation page (dashboard/) and the technical dashboards (dashboard-technical/) are published under the same
// Pages scope (.github/workflows/pages.yml); their pages are not the app's, so a navigation there goes to the network
// instead of the app shell.
const NOT_APP = [`${SCOPE}dashboard/`, `${SCOPE}dashboard-technical/`, `${SCOPE}design/`];

self.addEventListener('install', (event) => {
  // No skipWaiting here: a new version waits until the person presses "Reîncarcă" (D-428).
  // `reload` skips the HTTP cache: a stale index.html would name assets that are gone. Files under assets/ carry a content
  // hash in their name, so a copy in the HTTP cache is the right one and is not downloaded again.
  const requests = PRECACHE.map(
    (url) => new Request(url, { cache: url.startsWith(`${SCOPE}assets/`) ? 'default' : 'reload' }),
  );
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(requests)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith('reps-shell-') && k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

const fromShell = (path) =>
  caches
    .open(CACHE)
    .then((cache) => cache.match(path))
    .then((response) => response || Response.error());

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (NOT_APP.some((prefix) => url.pathname.startsWith(prefix))) return;
  if (request.mode === 'navigate' && url.pathname.startsWith(SCOPE)) {
    event.respondWith(fromShell(SHELL));
  } else if (SHELL_FILES.has(url.pathname)) {
    event.respondWith(fromShell(url.pathname));
  }
});
