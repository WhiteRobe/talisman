// 性能探针：prep.sh 把它插到被测页面 <head> 的最前面，按网址参数跑一项测量，结果（JSON）写进 document.title = 'PERF:…'。
// ?probe=home：首页加载（首屏 JS 字节 = load 之前开始下载的脚本、FCP、长任务、堆）
// ?probe=game&packs=a,b[&wait=ms][&attrs=1]：在 localStorage 里造一份本机存档、改 hash 进对局（wait：首页停多久再进，缺省 1500），
//   记进对局耗时（到版图 SVG 出现再过两帧），然后采样：静止 5 秒 → 滚轮来回缩放 4 秒 → 再静止 3 秒；
//   帧间隔、应用自己排的 rAF 回调次数 / 耗时、长帧（LoAF）。attrs=1 时统计缩放期间每种 setAttribute 的次数
window.__lt = [];
try { new PerformanceObserver((l) => window.__lt.push(...l.getEntries())).observe({ type: 'longtask', buffered: true }); } catch (e) {}
(function () {
  const q = new URLSearchParams(location.search);
  const mode = q.get('probe');
  if (!mode) return;
  const home = async () => {
  // 首页加载指标：脚本字节、FCP、长任务结束时间（TTI 近似）
  await new Promise((r) => setTimeout(r, 3000));
  const nav = performance.getEntriesByType('navigation')[0];
  const res = performance.getEntriesByType('resource');
  const jsAll = res.filter((e) => /\.js(\?|$)/.test(e.name) && !/probe\.js/.test(e.name));
  const js = jsAll.filter((e) => e.startTime < nav.loadEventEnd);
  const css = res.filter((e) => /\.css(\?|$)/.test(e.name));
  const sum = (a, k) => a.reduce((s, e) => s + (e[k] || 0), 0);
  const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime;
  const lt = window.__lt || [];
  const lastLong = lt.filter((e) => e.startTime < nav.loadEventEnd + 500).reduce((m, e) => Math.max(m, e.startTime + e.duration), 0);
  return JSON.stringify({
    jsFiles: js.map((e) => e.name.split('/').pop() + ':' + Math.round(e.decodedBodySize / 1024) + 'K'),
    jsDecodedKB: Math.round(sum(js, 'decodedBodySize') / 1024),
    jsAllKB: Math.round(sum(jsAll, 'decodedBodySize') / 1024), jsAllFiles: jsAll.length,
    jsTransferKB: Math.round(sum(js, 'encodedBodySize') / 1024),
    cssDecodedKB: Math.round(sum(css, 'decodedBodySize') / 1024),
    dcl: Math.round(nav.domContentLoadedEventEnd),
    load: Math.round(nav.loadEventEnd),
    fcp: Math.round(fcp),
    longTasks: lt.length,
    longTaskMs: Math.round(lt.reduce((s, e) => s + e.duration, 0)),
    tti: Math.round(Math.max(fcp || 0, lastLong, nav.domContentLoadedEventEnd)),
    heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null,
    imgs: res.filter((e) => /\.(webp|png|jpg)/.test(e.name)).length,
  });
};
  const game = async () => {
  // 进对局耗时 + 对局静止 / 全景缩放时的帧开销
  const P = window.__P || { packs: ['base'] };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const raf = () => new Promise((r) => requestAnimationFrame(r));
  // 包一层 rAF：统计应用自己排的 rAF 回调次数和耗时
  if (!window.__rafWrapped) {
    window.__rafWrapped = true;
    const orig = window.requestAnimationFrame.bind(window);
    window.__rs = { n: 0, ms: 0, on: false };
    window.requestAnimationFrame = (cb) => orig((t) => {
      if (!window.__rs.on) return cb(t);
      const s = performance.now();
      try { cb(t); } finally { window.__rs.n++; window.__rs.ms += performance.now() - s; }
    });
  }
  const KEY = 'tl.saves.v1';
  const id = 'perf' + Math.random().toString(36).slice(2, 7);
  const now = Date.now();
  const all = JSON.parse(localStorage.getItem(KEY) || '{}');
  all[id] = { id, seed: 12345, options: { trophy: 7, raceToCrown: false, charPick: 'random', bonusStat: false, packs: P.packs, variants: [], ending: 'command', endingHidden: false }, seats: [{ name: '我', ai: false }, { name: 'AI', ai: true }], v: 5, history: [], createdAt: now, updatedAt: now, summary: { round: 1, over: false, chars: [] } };
  localStorage.setItem(KEY, JSON.stringify(all));
  const t0 = performance.now();
  location.hash = '#/offline/' + id;
  while (!document.querySelector('.map svg')) { await raf(); if (performance.now() - t0 > 20000) return 'timeout'; }
  await raf(); await raf();
  const enter = performance.now() - t0;
  await sleep(1500);
  for (let k = 0; k < 3; k++) { const b = [...document.querySelectorAll('button')].find((b) => /出发/.test(b.textContent)); if (b) { b.click(); break; } await sleep(1000); }
  await sleep(5000);
  // 采样：自己的 rAF 测帧间隔，PerformanceObserver 收集长帧
  async function sample(ms, during, name) {
    document.title = 'PH:' + name; await new Promise((r) => setTimeout(r, 300));
    const loaf = [];
    let ob;
    try { ob = new PerformanceObserver((l) => loaf.push(...l.getEntries())); ob.observe({ type: 'long-animation-frame' }); } catch {}
    window.__rs.n = 0; window.__rs.ms = 0; window.__rs.on = true;
    const iv = [];
    let last = performance.now();
    const end = last + ms;
    let i = 0;
    while (performance.now() < end) {
      if (during) during(i++);
      await new Promise((r) => requestAnimationFrame(r));
      const t = performance.now(); iv.push(t - last); last = t;
    }
    window.__rs.on = false;
    document.title = 'PH:-'; await new Promise((r) => setTimeout(r, 300));
    ob?.disconnect();
    iv.sort((a, b) => a - b);
    const avg = iv.reduce((a, b) => a + b, 0) / iv.length;
    return {
      frames: iv.length, avgFrameMs: +avg.toFixed(2), p95FrameMs: +iv[Math.floor(iv.length * 0.95)].toFixed(2),
      appRafPerSec: +(window.__rs.n / (ms / 1000)).toFixed(1), appRafMsPerSec: +(window.__rs.ms / (ms / 1000)).toFixed(1),
      longFrames: loaf.length, longFrameMs: Math.round(loaf.reduce((s, e) => s + e.duration, 0)),
    };
  }
  const idle = await sample(5000, null, 'idle');
  const map = document.querySelector('.map');
  const r = map.getBoundingClientRect();
  const attrs = {};
  const origSA = Element.prototype.setAttribute;
  if (q.get('attrs')) Element.prototype.setAttribute = function (n, v) { const k = this.tagName + '.' + n; attrs[k] = (attrs[k] || 0) + 1; return origSA.call(this, n, v); };
  const zoom = await sample(4000, (i) => {
    const dir = Math.floor(i / 20) % 2 ? 1 : -1;
    map.dispatchEvent(new WheelEvent('wheel', { deltaY: 40 * dir, clientX: r.left + r.width * 0.5, clientY: r.top + r.height * 0.45, bubbles: true, cancelable: true }));
  }, 'zoom');
  Element.prototype.setAttribute = origSA;
  await sleep(1500);
  const idle2 = await sample(3000, null, 'idleAfter');
  return JSON.stringify({ attrs: Object.entries(attrs).sort((a, b) => b[1] - a[1]).slice(0, 15), packs: P.packs.join('+'), enterMs: Math.round(enter), idle, zoom, idleAfter: idle2, heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null, dom: document.getElementsByTagName('*').length, imgs: performance.getEntriesByType('resource').filter((e) => /\.(webp|png|jpg)/.test(e.name)).length, imgKB: Math.round(performance.getEntriesByType('resource').filter((e) => /\.(webp|png|jpg)/.test(e.name)).reduce((s, e) => s + (e.decodedBodySize || 0), 0) / 1024) });
};
  window.addEventListener('load', async () => {
    let r;
    try {
      if (mode === 'home') r = await home();
      else { await new Promise((s) => setTimeout(s, +(q.get('wait') ?? 1500))); window.__P = { packs: (q.get('packs') || 'base').split(',') }; r = await game(); }
    } catch (e) { r = 'ERR ' + e; }
    document.title = 'PERF:' + r;
  });
})();
