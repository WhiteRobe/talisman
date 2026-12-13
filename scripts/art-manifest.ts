// 列出已经生成的插画，前端据此决定显示插画还是占位图（public/art 不进 git）。
// ART_UI：界面素材（public/art/ui/<kind>/<id>.webp，清单见 scripts/artgen/ui-assets.json），键是 "<kind>/<id>"；
// 没有位图的条目前端用手绘 SVG 顶上（src/client/icons.tsx、game/CardBack.tsx、game/Standee.tsx）。
// ART_BOARD：版图重绘素材（public/art/board-redraw/<版图>/<id>.webp，清单见 scripts/artgen/board-assets.json），键是 "<版图>/<id>"；
// 某块版图一张风景都没画好时退回经典底图（src/client/game/board-art.ts）。
// ART_LOW：版图大图（重绘风景 / 覆盖图、经典扫描图，宽 ≥ 1000 像素）的低清预览 <id>.s.webp（宽 1/4），键是原图的网址路径。
// 没有或比原图旧就用 cwebp 重新生成；渲染层先铺低清图、大图解码好了再换上（game/LowFirst.tsx）。没装 cwebp 时跳过，清单里只列已有的。
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, openSync, readSync, closeSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';

const webps = (dir: string) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.webp') && !f.endsWith('.t.webp') && !f.endsWith('.s.webp')).map((f) => f.slice(0, -5)).sort() : []);
const list = (kind: string) => webps(`public/art/${kind}`);
const ui = existsSync('public/art/ui')
  ? readdirSync('public/art/ui', { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap((d) => webps(`public/art/ui/${d.name}`).map((id) => `${d.name}/${id}`)).sort()
  : [];
const sub = (root: string) => (existsSync(root)
  ? readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap((d) => webps(`${root}/${d.name}`).map((id) => `${d.name}/${id}`)).sort()
  : []);
const board = sub('public/art/board-redraw');

/** webp 的宽度（读文件头：VP8X / VP8 / VP8L） */
function webpWidth(f: string): number {
  const b = Buffer.alloc(30);
  const fd = openSync(f, 'r');
  readSync(fd, b, 0, 30, 0);
  closeSync(fd);
  const tag = b.toString('ascii', 12, 16);
  if (tag === 'VP8X') return b.readUIntLE(24, 3) + 1;
  if (tag === 'VP8 ') return b.readUInt16LE(26) & 0x3fff;
  if (tag === 'VP8L') return (b.readUInt32LE(21) & 0x3fff) + 1;
  return 0;
}
let cwebp = true;
const low: string[] = [];
let made = 0;
// 经典扫描图（board-s 本身就是主版图的半尺寸版，不再做）
const classic = webps('public/art/board').filter((id) => id !== 'board-s').map((id) => `board/${id}`);
for (const key of [...board.map((k) => `board-redraw/${k}`), ...classic]) {
  const src = `public/art/${key}.webp`, dst = `public/art/${key}.s.webp`;
  const w = webpWidth(src);
  if (w < 1000) continue;
  if (cwebp && (!existsSync(dst) || statSync(dst).mtimeMs < statSync(src).mtimeMs)) {
    try {
      execFileSync('cwebp', ['-quiet', '-q', '55', '-resize', String(Math.round(w / 4)), '0', src, '-o', dst]);
      made++;
    } catch {
      cwebp = false;
      console.warn('没有 cwebp（或转换失败），跳过版图低清预览的生成');
    }
  }
  if (existsSync(dst)) low.push(`/art/${key}.webp`);
}
const out = `// 由 scripts/art-manifest.ts 生成，勿手改\nexport const ART_CARDS = new Set<string>(${JSON.stringify(list('cards'))});\nexport const ART_CHARS = new Set<string>(${JSON.stringify(list('characters'))});\nexport const ART_UI = new Set<string>(${JSON.stringify(ui)});\nexport const ART_BOARD = new Set<string>(${JSON.stringify(board)});\nexport const ART_LOW = new Set<string>(${JSON.stringify(low)});\n`;
writeFileSync('src/client/art-manifest.ts', out);
// 插画版本表 public/art-rev.json：public/art 下每个文件（相对路径）→ 内容哈希前 8 位。
// 离线缓存（public/sw.js）每次打开页面取一次，哈希变了的插画从缓存里删掉——重画的图沿用原文件名，不这样会一直显示缓存里的旧图。
const rev: Record<string, string> = {};
const walk = (dir: string) => {
  for (const d of readdirSync(dir, { withFileTypes: true })) {
    const f = `${dir}/${d.name}`;
    if (d.isDirectory()) walk(f);
    else if (/\.(webp|png|jpg|svg)$/.test(d.name)) rev[f.slice('public/art/'.length)] = createHash('md5').update(readFileSync(f)).digest('hex').slice(0, 8);
  }
};
if (existsSync('public/art')) walk('public/art');
writeFileSync('public/art-rev.json', JSON.stringify(Object.fromEntries(Object.keys(rev).sort().map((k) => [k, rev[k]]))));
console.log(`插画清单：卡牌 ${list('cards').length}，角色 ${list('characters').length}，界面素材 ${ui.length}，版图重绘 ${board.length}（低清预览 ${low.length}，本次生成 ${made}）`);
