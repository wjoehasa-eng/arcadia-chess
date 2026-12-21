/* 아르카디아 체스 연대기 — 서비스워커 (PWA 자동 업데이트 + 오프라인 안전망)
 *
 * 원칙
 *  - 문서(HTML)는 항상 네트워크 우선(network-first, cache: 'no-store')으로 받는다.
 *    → 배포 직후 아이패드 홈 화면 앱에서도 새 버전을 즉시 받는다.
 *  - 네트워크가 없을 때만 캐시된 index.html로 연다.
 *  - 아이콘·매니페스트 같은 정적 파일만 캐시 우선(백그라운드 갱신).
 *  - 새 sw.js가 설치되면 skipWaiting → 페이지가 controllerchange에서 (대국 중이 아니면) 새로고침한다.
 */
const VERSION = 'arcadia-chess-v2026-12-21-1';
const SHELL_URL = new URL('./index.html', self.registration.scope).href;
const ASSETS = ['./manifest.webmanifest', './icon-192.png', './icon-512.png'].map(p => new URL(p, self.registration.scope).href);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      .then(cache => Promise.allSettled([cache.add(SHELL_URL), ...ASSETS.map(u => cache.add(u))]))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .catch(() => {})
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const d = event.data;
  if (d === 'SKIP_WAITING' || (d && d.type === 'SKIP_WAITING')) {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  const isDoc = req.mode === 'navigate' ||
    (req.headers.get('accept') || '').includes('text/html') ||
    url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');

  if (isDoc) {
    // 네트워크 우선 — 배포된 새 index.html을 즉시 받아온다
    event.respondWith((async () => {
      try {
        const fresh = await fetch(new Request(req.url, { cache: 'no-store', credentials: 'same-origin' }));
        if (fresh && fresh.ok) {
          try {
            const cache = await caches.open(VERSION);
            await cache.put(SHELL_URL, fresh.clone());
          } catch (e) {}
          return fresh;
        }
        throw new Error('bad-status');
      } catch (e) {
        try {
          const cached = await caches.match(SHELL_URL);
          if (cached) return cached;
        } catch (e2) {}
        return new Response('<h1>오프라인이라 앱을 불러오지 못했어요.</h1>', {
          status: 503,
          headers: { 'Content-Type': 'text/html; charset=utf-8' }
        });
      }
    })());
    return;
  }

  // 그 밖의 같은 출처 정적 파일: 캐시 먼저, 뒤에서 조용히 갱신
  event.respondWith((async () => {
    let cached = null;
    try { cached = await caches.match(req, { ignoreSearch: true }); } catch (e) {}
    const net = fetch(req).then(async (res) => {
      if (res && res.ok) {
        try { const c = await caches.open(VERSION); await c.put(req, res.clone()); } catch (e) {}
      }
      return res;
    }).catch(() => cached);
    return cached || net;
  })());
});
