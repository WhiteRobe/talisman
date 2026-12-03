// 插画来源登记：每张图是 Codex 画的还是 Workers AI 画的（计划逐步用 Codex 重画 Workers AI 的图）。
// 用法：
//   npx tsx scripts/artgen/provenance.ts            扫描 public/art，补登没记录的图并打印统计
//   npx tsx scripts/artgen/provenance.ts --list workers-ai   列出某个来源的条目（kind/id，逗号分隔）
// 判定规则（只用于还没登记的图）：art-src 里原图是 .png → codex（codex-artgen 技能存 png）；
// 原图是 .jpg 且生成于 2026-12-02 之后 → codex（早期的 Codex 脚本存 jpg）；其余 → workers-ai。
// gen.ts（Workers AI）每画完一张会直接登记 workers-ai，不走这个判定。
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';

export type Source = 'codex' | 'workers-ai';
export const PROV_FILE = 'scripts/artgen/provenance.json';
const CODEX_SINCE = new Date('2026-12-02T00:00:00+08:00').getTime();

export function loadProv(): Record<string, { by: Source; at: string }> {
  return existsSync(PROV_FILE) ? JSON.parse(readFileSync(PROV_FILE, 'utf8')) : {};
}
export function saveProv(p: Record<string, { by: Source; at: string }>) {
  writeFileSync(PROV_FILE, JSON.stringify(Object.fromEntries(Object.entries(p).sort(([a], [b]) => a.localeCompare(b))), null, 1) + '\n');
}
export function mark(key: string, by: Source) {
  const p = loadProv();
  p[key] = { by, at: new Date().toISOString() };
  saveProv(p);
}

function guess(kind: string, id: string): { by: Source; at: string } {
  const png = `art-src/${kind}/${id}.png`, jpg = `art-src/${kind}/${id}.jpg`;
  if (existsSync(png)) return { by: 'codex', at: statSync(png).mtime.toISOString() };
  if (existsSync(jpg)) {
    const t = statSync(jpg).mtime;
    return { by: t.getTime() >= CODEX_SINCE ? 'codex' : 'workers-ai', at: t.toISOString() };
  }
  const w = `public/art/${kind}/${id}.webp`;
  const t = statSync(w).mtime;
  return { by: t.getTime() >= CODEX_SINCE ? 'codex' : 'workers-ai', at: t.toISOString() };
}

if (process.argv[1]?.endsWith('provenance.ts')) {
  const p = loadProv();
  for (const kind of ['cards', 'characters']) {
    if (!existsSync(`public/art/${kind}`)) continue;
    for (const f of readdirSync(`public/art/${kind}`)) {
      if (!f.endsWith('.webp') || f.endsWith('.t.webp')) continue;
      const id = f.slice(0, -5);
      const key = `${kind}/${id}`;
      if (!p[key]) p[key] = guess(kind, id);
    }
  }
  // 深渊国度版图格子是 Codex 画的
  for (const x of ['x1', 'x2', 'x3', 'x4', 'x5', 'x6']) if (existsSync(`public/art/board/deep/${x}.webp`) && !p[`board/deep/${x}`]) p[`board/deep/${x}`] = { by: 'codex', at: statSync(`public/art/board/deep/${x}.webp`).mtime.toISOString() };
  // 界面素材（public/art/ui/<kind>/）只有 Codex 画（ui-gen.ts 画完会直接登记，这里补登漏掉的）
  if (existsSync('public/art/ui')) for (const kind of readdirSync('public/art/ui')) {
    if (!statSync(`public/art/ui/${kind}`).isDirectory()) continue;
    for (const f of readdirSync(`public/art/ui/${kind}`)) {
      if (!f.endsWith('.webp') || f.endsWith('.t.webp')) continue;
      const key = `ui/${kind}/${f.slice(0, -5)}`;
      if (!p[key]) p[key] = { by: 'codex', at: statSync(`public/art/ui/${kind}/${f}`).mtime.toISOString() };
    }
  }
  // 版图重绘素材（public/art/board-redraw/<版图>/）只有 Codex 画（board-gen.ts 画完会直接登记，这里补登漏掉的）
  if (existsSync('public/art/board-redraw')) for (const b of readdirSync('public/art/board-redraw')) {
    if (!statSync(`public/art/board-redraw/${b}`).isDirectory()) continue;
    for (const f of readdirSync(`public/art/board-redraw/${b}`)) {
      if (!f.endsWith('.webp') || f.endsWith('.t.webp')) continue;
      const key = `board-redraw/${b}/${f.slice(0, -5)}`;
      if (!p[key]) p[key] = { by: 'codex', at: statSync(`public/art/board-redraw/${b}/${f}`).mtime.toISOString() };
    }
  }
  saveProv(p);
  const li = process.argv.indexOf('--list');
  if (li > 0) {
    console.log(Object.entries(p).filter(([, v]) => v.by === process.argv[li + 1]).map(([k]) => k).join(','));
  } else {
    const n = (s: Source) => Object.values(p).filter((v) => v.by === s).length;
    console.log(`插画来源：Codex ${n('codex')} 张，Workers AI ${n('workers-ai')} 张`);
  }
}
