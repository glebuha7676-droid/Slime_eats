/* Only the packaged game's own, revisioned assets. SDK, app shell and saves
   always keep their normal network/lifecycle. */
'use strict';
const scope = new URL(self.registration.scope);
const revision = new URL(self.location.href).searchParams.get('rev');
const prefix = 'slime-game-assets:' + scope.pathname + ':';
const cacheName = prefix + revision;
let assetsCache;
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
// Retain the former cache during an update so open tabs can finish a run.
self.addEventListener('message', event => {
  if (event.data !== 'slime-assets-ready') return;
  event.waitUntil((async () => {
    const other = (await caches.keys()).filter(key => key.startsWith(prefix) && key !== cacheName);
    await Promise.all(other.slice(0, -1).map(key => caches.delete(key)));
  })().catch(() => {}));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !revision) return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const relative = url.pathname.slice(scope.pathname.length);
  if (!/^(assets\/|effects-lab\/assets\/)/.test(relative)) return;
  // The trusted build manifest provides the key. Runtime cache-busters and
  // sprite-model query parameters do not change the underlying file.
  url.search = '';
  event.respondWith((async () => {
    let cached;
    try {
      assetsCache ||= caches.open(cacheName).catch(error => {assetsCache = null; throw error;});
      cached = await (await assetsCache).match(url.href);
    } catch (_) {}
    if (!cached) return fetch(request);
    const range = request.headers.get('range');
    if (!range) return cached;
    const match = /^bytes=(\d*)-(\d*)$/i.exec(range);
    if (!match || (!match[1] && !match[2])) return cached;
    const blob = await cached.blob(), size = blob.size;
    const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
    const end = match[1] && match[2] ? Math.min(Number(match[2]),size-1) : size-1;
    if (start > end || start >= size) return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
    const headers = new Headers(cached.headers);
    headers.set('Content-Range','bytes '+start+'-'+end+'/'+size);
    headers.set('Content-Length',String(end-start+1));
    headers.set('Accept-Ranges','bytes');
    return new Response(blob.slice(start,end+1),{status:206,headers});
  })());
});
