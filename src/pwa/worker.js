/* The build prepends VERSION, FILES and SCRIPT with release-specific data. */
const prefix = `magic-color:${self.registration.scope}:`;
const current = prefix + VERSION;
const root = new URL(self.registration.scope);
const fullURL = path => new URL(path, root).href;
const marker = fullURL('__offline_complete__');
const assets = new Set(FILES);

async function progress(done) {
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  clients.filter(client => client.url.startsWith(root.href))
    .forEach(client => client.postMessage({ type: 'OFFLINE_PROGRESS', done, total: FILES.length }));
}

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(current);
  let done = 0;
  let index = 0;
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (index < FILES.length) {
      const path = FILES[index++];
      const url = fullURL(path);
      if (!await cache.match(url)) {
        const response = await fetch(url, { cache: 'no-cache' });
        if (!response.ok || response.redirected) throw new Error(`Ressource indisponible: ${path}`);
        const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer()));
        const fingerprint = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
        if (fingerprint !== INTEGRITY[path]) throw new Error(`Ressource d’une autre version: ${path}`);
        await cache.put(url, response);
      }
      done++;
      if (done % 8 === 0 && done < FILES.length) await progress(done);
    }
  }));
  await cache.put(marker, new Response(VERSION));
})()));

self.addEventListener('activate', event => event.waitUntil((async () => {
  // Keep the installed version that old, still-open pages can request by build ID.
  await self.clients.claim();
  await progress(FILES.length);
})()));

self.addEventListener('message', event => {
  if (event.data?.type === 'ACTIVATE') event.waitUntil(self.skipWaiting());
  if (event.data?.type === 'STATUS') event.waitUntil((async () => {
    const cache = await caches.open(current);
    if (await cache.match(marker)) event.source?.postMessage({ type: 'OFFLINE_PROGRESS', done: FILES.length, total: FILES.length });
  })());
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || !url.href.startsWith(root.href) || url.pathname === new URL(SCRIPT, root).pathname) return;
  const path = url.pathname.slice(root.pathname.length);
  const version = url.searchParams.get('mc');
  if (event.request.mode === 'navigate') {
    const document = assets.has(path) && path.endsWith('.html') ? path : 'index.html';
    event.respondWith(caches.open(current).then(cache => cache.match(fullURL(document))).then(response => response || fetch(event.request)));
  } else if (assets.has(path) || version && /^[a-f0-9]{16}$/.test(version)) {
    event.respondWith((async () => {
      if (version && /^[a-f0-9]{16}$/.test(version) && await caches.has(prefix + version)) {
        const previous = await caches.open(prefix + version);
        const response = await previous.match(fullURL(path));
        if (response) return response;
      }
      const cache = await caches.open(current);
      return await cache.match(fullURL(path)) || fetch(event.request);
    })());
  }
});
