/* 개인 번역기 서비스 워커
   - 앱 화면(index.html): 네트워크 우선, 오프라인이면 저장해 둔 것 사용 → 업데이트가 바로 반영됨
   - 글꼴·아이콘: 한 번 받으면 저장해 두고 재사용
   - Gemini·Worker 등 다른 주소로 가는 요청은 건드리지 않음 (저장 안 함) */
const CACHE = 'novel-tr-v1';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== location.origin) return;            // 외부 요청은 그대로 통과
  if (req.mode === 'navigate') {                         // 앱 화면
    e.respondWith(fetch(req).then(r => {
      if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put('./', cp)); }
      return r;
    }).catch(() => caches.match('./').then(r => r || caches.match('index.html'))));
    return;
  }
  if (/\/(fonts|icons)\//.test(u.pathname)) {           // 글꼴·아이콘
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
      if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
      return r;
    })));
    return;
  }
  e.respondWith(fetch(req).catch(() => caches.match(req, {ignoreSearch: true})));
});
