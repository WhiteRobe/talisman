// 构建后检查：
// 1. 前端产物不能包含服务端会话密钥等秘密；
// 2. 体积：首屏（index.html 引用的入口 + 它静态 import 的块）要小，对局 / 图鉴 / 设置等都应是按需加载的块；
//    单个块、Worker 包都有上限。超了就失败，免得哪次改动又把引擎拉回首屏。
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const dir = 'dist/client';
const files: string[] = [];
const walk = (d: string) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) {
      if (f !== 'art') walk(p);
    } else if (/\.(js|css|html|json)$/.test(f)) files.push(p);
  }
};
walk(dir);
const content = files.map((f) => readFileSync(f, 'utf8')).join('\n');
const banned = ['SESSION_SECRET', 'pass_hash', 'cloudflare:workers'];
const leaks = banned.filter((b) => content.includes(b));
if (leaks.length) {
  console.error('前端产物包含服务端代码或秘密：' + leaks.join(', '));
  process.exit(1);
}

// ---- 体积 ----
const KB = 1024;
/** 首屏 JS（未压缩）上限：入口 + 静态依赖。拆分前是一个约 1.8 MB 的 index.js */
const FIRST_JS_MAX = 300 * KB;
/** 首屏 JS gzip 后上限 */
const FIRST_JS_GZ_MAX = 110 * KB;
/** 单个按需加载块上限（引擎 + 全部扩展规则是最大的一块，约 760 KB） */
const CHUNK_MAX = 900 * KB;
/** Worker 包上限（已压缩；未压缩时约 1.8 MB） */
const WORKER_MAX = 1500 * KB;

const errors: string[] = [];
const kb = (n: number) => `${(n / KB).toFixed(1)} KB`;
const html = readFileSync(join(dir, 'index.html'), 'utf8');
const entries = [...html.matchAll(/<script[^>]+src="\/assets\/([^"]+\.js)"/g)].map((m) => m[1]);
if (!entries.length) errors.push('index.html 里没找到入口脚本');
// 顺着静态 import（import{..}from"./x.js" / import"./x.js"）收集首屏要下载解析的块；import(`./x.js`) 是按需加载，不算
const first = new Set<string>();
const visit = (f: string) => {
  if (first.has(f)) return;
  first.add(f);
  const src = readFileSync(join(dir, 'assets', f), 'utf8');
  for (const m of src.matchAll(/(?:from|import)\s*"\.\/([^"]+\.js)"/g)) visit(m[1]);
};
entries.forEach(visit);
let firstRaw = 0;
let firstGz = 0;
for (const f of first) {
  const buf = readFileSync(join(dir, 'assets', f));
  firstRaw += buf.length;
  firstGz += gzipSync(buf).length;
}
console.log(`首屏 JS：${first.size} 个文件，${kb(firstRaw)}（gzip ${kb(firstGz)}）`);
if (firstRaw > FIRST_JS_MAX) errors.push(`首屏 JS ${kb(firstRaw)} 超过上限 ${kb(FIRST_JS_MAX)}：是不是把对局 / 引擎 / 卡牌数据静态 import 进了首页？`);
if (firstGz > FIRST_JS_GZ_MAX) errors.push(`首屏 JS gzip ${kb(firstGz)} 超过上限 ${kb(FIRST_JS_GZ_MAX)}`);
// 首屏不该带引擎：引擎里的标志性字符串出现在首屏块里就报错
const firstSrc = [...first].map((f) => readFileSync(join(dir, 'assets', f), 'utf8')).join('\n');
for (const mark of ['replayPartial']) if (firstSrc.includes(mark)) errors.push(`首屏 JS 里出现了引擎代码（${mark}）`);

const chunks = readdirSync(join(dir, 'assets')).filter((f) => f.endsWith('.js'));
let total = 0;
for (const f of chunks) {
  const n = statSync(join(dir, 'assets', f)).size;
  total += n;
  if (n > CHUNK_MAX) errors.push(`${f} ${kb(n)} 超过单块上限 ${kb(CHUNK_MAX)}`);
}
const biggest = chunks.map((f) => [f, statSync(join(dir, 'assets', f)).size] as const).sort((a, b) => b[1] - a[1]).slice(0, 4);
console.log(`全部 JS：${chunks.length} 个块，${kb(total)}；最大：${biggest.map(([f, n]) => `${f.replace(/-[\w-]{8}\.js$/, '')} ${kb(n)}`).join('，')}`);

// Worker：只放服务端（引擎 + 房间 + API），不该带前端代码
const workerDir = readdirSync('dist').map((d) => join('dist', d)).find((d) => d !== dir && existsSync(join(d, 'wrangler.json')));
if (workerDir) {
  const wf = join(workerDir, 'index.js');
  const w = readFileSync(wf, 'utf8');
  const n = Buffer.byteLength(w);
  console.log(`Worker：${kb(n)}（gzip ${kb(gzipSync(w).length)}）`);
  if (n > WORKER_MAX) errors.push(`Worker 包 ${kb(n)} 超过上限 ${kb(WORKER_MAX)}`);
  for (const mark of ['preact', 'document.createElement', 'localStorage']) if (w.includes(mark)) errors.push(`Worker 包里出现了前端代码（${mark}）`);
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`产物检查通过（${files.length} 个文件）`);
