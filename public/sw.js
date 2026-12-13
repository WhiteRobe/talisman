// 离线缓存：/assets/（文件名带哈希）缓存优先；插画 /art/ 缓存优先，但每次打开页面先对一遍插画版本表 /art-rev.json
// （scripts/art-manifest.ts 生成：文件 → 内容哈希），哈希变了的从缓存删掉再取新的——重画的插画沿用原文件名，这样打开就是新图；
// 页面导航网络优先（断网时回退到缓存的 index.html）。/api 与 /ws 不缓存。
// 改版本号会清掉旧缓存（tl-v1 时代 /art/ 缓存优先永不更新；tl-v2 先给缓存再后台更新，重画的图第一次打开还是旧的；tl-v3 起按版本表删）。
const CACHE = 'tl-v3';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/icon.svg', '/manifest.webmanifest'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
  revReady = syncRev();
});

// ---- 插画版本表 ----
const REV_KEY = '/__art-rev';
let revReady = null;
/** 取最新的版本表，和上次存下的比，删掉缓存里哈希变了（或已经没有）的插画；第一次没有旧表时把缓存的插画全清一遍 */
function syncRev() {
  return fetch('/art-rev.json', { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : null))
    .then(async (rev) => {
      if (!rev) return;
      const c = await caches.open(CACHE);
      const prev = await c.match(REV_KEY);
      const old = prev ? await prev.json() : null;
      const keys = await c.keys();
      await Promise.all(keys.filter((k) => {
        const p = new URL(k.url).pathname;
        if (!p.startsWith('/art/')) return false;
        const id = decodeURIComponent(p.slice(5));
        return !old || old[id] !== rev[id];
      }).map((k) => c.delete(k)));
      await c.put(REV_KEY, new Response(JSON.stringify(rev), { headers: { 'Content-Type': 'application/json' } }));
    })
    .catch(() => {});
}
/** 插画请求先等版本表对完（最多 1.5 秒，断网 / 慢网不卡住） */
const revWait = () => (revReady ? Promise.race([revReady, new Promise((r) => setTimeout(r, 1500))]) : Promise.resolve());

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/ws/')) return;
  if (req.mode === 'navigate') {
    revReady = syncRev();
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
    // 版本表对完以后：缓存里有就用（变过的已经删了），没有再取；取新图时绕过浏览器的 HTTP 缓存，免得又拿到旧的
    e.respondWith(revWait().then(() => caches.match(req)).then((hit) => hit || fetch(req, { cache: 'no-cache' }).then(keep)));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then(keep)));
});
