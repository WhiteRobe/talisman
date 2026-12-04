// node scripts/perf/srcmap.mjs <产物.js> [sourcemap，缺省同名 .map] [目录层数]：按 sourcemap 把产物字节归到源文件 / 目录，看体积构成
// （按 UTF-16 长度算，中文多的文件会偏小，只看相对比例）。先用 vite build --sourcemap 出 map
import fs from 'node:fs';
const [js, mapf0, depthArg = '3'] = process.argv.slice(2);
const mapf = mapf0 || js + '.map';
const code = fs.readFileSync(js, 'utf8');
const map = JSON.parse(fs.readFileSync(mapf, 'utf8'));
const B = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const lines = code.split('\n');
const tot = {};
let src = 0;
map.mappings.split(';').forEach((ln, li) => {
  const L = lines[li] || '';
  let col = 0;
  const segs = [];
  for (const seg of ln.split(',')) {
    if (!seg) continue;
    const v = [];
    let sh = 0, val = 0;
    for (const ch of seg) {
      const d = B.indexOf(ch);
      val += (d & 31) << sh;
      if (d & 32) sh += 5;
      else { v.push(val & 1 ? -(val >>> 1) : val >>> 1); val = 0; sh = 0; }
    }
    col += v[0];
    if (v.length > 1) src += v[1];
    segs.push([col, v.length > 1 ? src : -1]);
  }
  for (let i = 0; i < segs.length; i++) {
    const end = i + 1 < segs.length ? segs[i + 1][0] : L.length;
    const s = segs[i][1];
    const k = s < 0 ? '(none)' : map.sources[s];
    tot[k] = (tot[k] || 0) + (end - segs[i][0]);
  }
});
const depth = +depthArg;
const g = {};
for (const [k, v] of Object.entries(tot)) {
  let p = k.replace(/^(\.\.\/)+/, '');
  if (p.includes('node_modules')) p = 'node_modules/' + p.split('node_modules/').pop().split('/').slice(0, 2).join('/');
  else p = p.split('/').slice(0, depth).join('/');
  g[p] = (g[p] || 0) + v;
}
const all = Object.values(g).reduce((a, b) => a + b, 0);
for (const [k, v] of Object.entries(g).sort((a, b) => b[1] - a[1]).slice(0, +(process.env.N || 40))) console.log((v / 1024).toFixed(1).padStart(8), 'KB', k);
console.log((all / 1024).toFixed(1).padStart(8), 'KB total');
