// 离线缓存：/assets/（文件名带哈希）缓存优先；插画 /art/ 先用缓存、同时后台重新取（插画换了同名文件，下次打开就是新的）；
// 页面导航网络优先（断网时回退到缓存的 index.html）。/api 与 /ws 不缓存。
// 改版本号会清掉旧缓存（tl-v1 时代 /art/ 是缓存优先、永不更新，重画过的插画一直显示旧图）。
const CACHE = 'tl-v2';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/icon.svg', '/manifest.webmanifest'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/ws/')) return;
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('/', copy));
          return res;
        })
        .catch(() => caches.match('/')),
    );
    return;
  }
  const keep = (res) => {
    if (res.ok && (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/art/'))) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
    }
    return res;
  };
  if (url.pathname.startsWith('/art/')) {
    // 先给缓存里的，后台按 ETag 重新验证并更新缓存
    e.respondWith(caches.match(req).then((hit) => {
      const net = fetch(req, { cache: 'no-cache' }).then(keep);
      if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
      return net;
    }));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then(keep)));
});
