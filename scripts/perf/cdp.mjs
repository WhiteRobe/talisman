// node scripts/perf/cdp.mjs <浏览器 CDP ws 地址> <页面地址> [CPU 降速倍数] [超时 ms] [net]
// 新开一个隔离的浏览器上下文（冷缓存），按倍数降 CPU（net：再限速 10 Mbps / 40ms），打开页面，等探针（probe.js）把结果写进 document.title 后打印；
// 探针用 document.title = 'PH:<阶段>' / 'PH:-' 标出采样区间，这里用 Performance.getMetrics 算出各区间主线程占用（任务 / 脚本 / 样式 / 布局）
import WebSocket from 'ws';
const [wsUrl, url, rate = '1', timeout = '60000', net = ''] = process.argv.slice(2);
const ws = new WebSocket(wsUrl);
let id = 0;
const pend = new Map();
const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
  const i = ++id;
  pend.set(i, { res, rej });
  ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) }));
});
ws.on('message', (m) => {
  const d = JSON.parse(m);
  if (d.id && pend.has(d.id)) { const p = pend.get(d.id); pend.delete(d.id); d.error ? p.rej(new Error(JSON.stringify(d.error))) : p.res(d.result); }
});
ws.on('open', async () => {
  try {
    const { browserContextId } = await send('Target.createBrowserContext', {});
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    await send('Emulation.setCPUThrottlingRate', { rate: +rate }, sessionId);
    await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false }, sessionId);
    if (net) { await send('Network.enable', {}, sessionId); await send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: 10e6 / 8, uploadThroughput: 5e6 / 8 }, sessionId); }
    await send('Page.navigate', { url }, sessionId);
    const end = Date.now() + +timeout;
    await send('Performance.enable', { timeDomain: 'timeTicks' }, sessionId);
    let title = '';
    let ph = null; const cpu = {};
    const metrics = async () => { const m = await send('Performance.getMetrics', {}, sessionId); const o = {}; for (const x of m.metrics) o[x.name] = x.value; return o; };
    while (Date.now() < end) {
      await new Promise((r) => setTimeout(r, 200));
      const r = await send('Runtime.evaluate', { expression: 'document.title', returnByValue: true }, sessionId).catch(() => null);
      title = r?.result?.value || '';
      if (title.startsWith('PH:')) {
        const name = title.slice(3);
        if (!ph && name !== '-') ph = { name, m: await metrics() };
        else if (ph && name === '-') {
          const m = await metrics(); const dt = m.Timestamp - ph.m.Timestamp;
          const d = (k) => +(((m[k] - ph.m[k]) / dt) * 100).toFixed(1);
          cpu[ph.name] = { taskPct: d('TaskDuration'), scriptPct: d('ScriptDuration'), stylePct: d('RecalcStyleDuration'), layoutPct: d('LayoutDuration') };
          ph = null;
        }
      }
      if (title.startsWith('PERF:')) break;
    }
    console.log(title);
    if (Object.keys(cpu).length) console.log('CPU', JSON.stringify(cpu));
    await send('Target.closeTarget', { targetId });
    await send('Target.disposeBrowserContext', { browserContextId });
  } catch (e) { console.error(e); }
  ws.close();
  process.exit(0);
});
