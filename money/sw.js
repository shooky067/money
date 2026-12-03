/* 나만의 가계부 서비스 워커 — 앱 파일을 바꾸면 CACHE_VERSION 숫자를 올려 주세요 */
const CACHE_VERSION = 'v1.0.0';
const APP_CACHE = 'gagyebu-app-' + CACHE_VERSION;
const FONT_CACHE = 'gagyebu-font-v1';
const FONT_CSS = 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css';
const APP_FILES = [
  './', './index.html', './manifest.webmanifest',
  './icons/favicon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(APP_CACHE);
    await cache.addAll(APP_FILES);
    try { const fc = await caches.open(FONT_CACHE); const r = await fetch(FONT_CSS, { mode: 'cors' }); if (r.ok) await fc.put(FONT_CSS, r); } catch (e) { /* 폰트는 없어도 앱은 동작 */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('gagyebu-app-') && k !== APP_CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 폰트(CSS·woff2): 캐시 먼저, 없으면 받아서 저장
  if (url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('/orioncactus/pretendard')) {
    event.respondWith((async () => {
      const cache = await caches.open(FONT_CACHE);
      const hit = await cache.match(req, { ignoreVary: true }) || await cache.match(req.url);
      if (hit) return hit;
      try { const res = await fetch(req); if (res.ok || res.type === 'opaque') cache.put(req, res.clone()); return res; }
      catch (e) { return new Response('', { status: 504 }); }
    })());
    return;
  }
  if (url.origin !== self.location.origin) return;

  // 페이지 이동: 네트워크 먼저(최신), 오프라인이면 저장해 둔 index.html
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try { const res = await fetch(req); const cache = await caches.open(APP_CACHE); cache.put('./index.html', res.clone()); return res; }
      catch (e) { return (await caches.match('./index.html', { ignoreSearch: true })) || (await caches.match('./')) || new Response('오프라인입니다.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }); }
    })());
    return;
  }

  // 그 밖의 앱 파일: 캐시 먼저
  event.respondWith((async () => {
    const hit = await caches.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try { const res = await fetch(req); if (res.ok) { const cache = await caches.open(APP_CACHE); cache.put(req, res.clone()); } return res; }
    catch (e) { return new Response('', { status: 504 }); }
  })());
});
