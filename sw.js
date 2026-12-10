/**
 * 웹앱 프롬프트 만들기 — 서비스 워커
 *  - 앱 화면(index.html·아이콘·글꼴)을 기기에 저장해 두어, 인터넷이 없어도 프롬프트를 만들 수 있어요.
 *  - 저장 기록·AI 다듬기(앱스크립트 API)는 절대 저장하지 않아요. 항상 서버에 바로 요청해요.
 *  - index.html은 "네트워크 먼저": 인터넷이 되면 언제나 새 버전, 안 되면 저장된 화면.
 *  - 아이콘·manifest를 바꿨다면 아래 CACHE 숫자를 올려 주세요(v1 → v2).
 */
const CACHE = 'wp-v2';
const SHELL = ['./', './index.html', './manifest.json', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 앱스크립트(데이터)는 건드리지 않음
  if (/script\.google(usercontent)?\.com$/.test(url.hostname)) return;

  // 화면(페이지): 네트워크 먼저, 실패하면 저장본
  // (GitHub Pages는 브라우저에 10분 동안 저장해 두게 하므로, no-cache로 매번 새 판이 있는지 확인해요)
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
        .then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); return res; })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // 글꼴(Pretendard, jsdelivr): 저장본 먼저, 없으면 받아서 저장
  if (url.hostname === 'cdn.jsdelivr.net') {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      }))
    );
    return;
  }

  // 같은 사이트의 나머지 파일(아이콘·manifest): 저장본을 바로 쓰고 뒤에서 새로 받아 둠
  if (url.origin === self.location.origin) {
    e.respondWith(
      caches.match(req).then(hit => {
        const net = fetch(req).then(res => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
          return res;
        }).catch(() => hit);
        return hit || net;
      })
    );
  }
});
