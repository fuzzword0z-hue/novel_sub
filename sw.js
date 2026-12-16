/* 개인 번역기 서비스 워커
   - 앱 화면(index.html): 브라우저 캐시를 쓰지 않고 항상 서버에서 새로 확인(no-cache), 오프라인이면 저장해 둔 것 사용 → 업데이트가 바로 반영됨
   - 글꼴·아이콘: 한 번 받으면 저장해 두고 재사용
   - Gemini·Worker 등 다른 주소로 가는 요청은 건드리지 않음 (저장 안 함) */
const CACHE = 'novel-tr-v3';   // 아이콘·글꼴을 바꾸면 숫자를 올려 예전 것을 지움
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, {cache: 'no-cache'})))).then(() => self.skipWaiting()));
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
    e.respondWith(fetch(req.url, {cache: 'no-cache', credentials: 'same-origin'}).then(r => {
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
  const html = /\/(index\.html)?$/.test(u.pathname);   // index.html을 직접 받을 때(업데이트 확인 등)도 캐시 없이
  e.respondWith(fetch(req, html ? {cache: 'no-cache'} : undefined).catch(() => caches.match(req, {ignoreSearch: true})));
});
