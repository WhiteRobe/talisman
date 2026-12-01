// 用法：先把 scripts/artgen/{worker.ts,wrangler.jsonc} 复制到仓库外的临时目录，在那里 `wrangler dev --port 8799`；
// 然后在仓库根目录 `npx tsx scripts/artgen/gen.ts [kind] [--force] [--ids=a,b]`。
// 原图存 art-src/（不提交），压缩成 webp 放到 public/art/（不提交，部署时随静态资源上传）。
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { mark } from './provenance';

const MODEL = '@cf/black-forest-labs/flux-2-klein-9b';
const ENDPOINT = process.env.ARTGEN ?? 'http://localhost:8799';
/** 正式图和缩略图尺寸（宽，高 0 = 等比） */
const SIZE: Record<string, { full: number; thumb: number }> = { characters: { full: 512, thumb: 160 }, cards: { full: 480, thumb: 200 } };

interface Item { kind: string; id: string; prompt: string; w: number; h: number }
const file = JSON.parse(readFileSync('scripts/artgen/prompts.json', 'utf8')) as { items: Item[] };
const only = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : null;
const force = process.argv.includes('--force');
const ids = process.argv.find((a) => a.startsWith('--ids='))?.slice(6).split(',');

const out = (it: Item, thumb = false) => `public/art/${it.kind}/${it.id}${thumb ? '.t' : ''}.webp`;
const todo = file.items.filter((it) => (!only || it.kind === only) && (!ids || ids.includes(it.id)) && (force || !existsSync(out(it))));
// --reverse：从清单末尾往前画（和 Codex 同时跑时，两边从两头往中间画，避免撞车）
if (process.argv.includes('--reverse')) todo.reverse();
console.log(`待生成 ${todo.length} 张`);

async function gen(it: Item) {
  const raw = `art-src/${it.kind}/${it.id}.jpg`;
  mkdirSync(`art-src/${it.kind}`, { recursive: true });
  mkdirSync(`public/art/${it.kind}`, { recursive: true });
  if (force || !existsSync(raw)) {
    for (let attempt = 0; ; attempt++) {
      // 显示尺寸只有 480–512px，按较小尺寸生成能省下约 60% 的免费额度
      const [w, h] = it.kind === 'characters' ? [576, 768] : [640, 480];
      const res = await fetch(ENDPOINT, { method: 'POST', body: JSON.stringify({ model: MODEL, prompt: it.prompt, width: w, height: h, seed: 7 }) });
      if (res.ok) {
        await writeFile(raw, Buffer.from(await res.arrayBuffer()));
        break;
      }
      const t = await res.text();
      if (attempt >= 2 || /quota|limit|4006|neuron/i.test(t)) throw new Error(`${it.id}: ${t.slice(0, 200)}`);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  convert(it);
}

/** 裁白边 → 压成正式图和缩略图 */
function convert(it: Item) {
  const raw = `art-src/${it.kind}/${it.id}.jpg`;
  const tmp = `art-src/${it.kind}/${it.id}.trim.png`;
  execFileSync('python3', ['-I', 'scripts/artgen/trim.py', raw, tmp]);
  const sz = SIZE[it.kind] ?? { full: 480, thumb: 160 };
  execFileSync('cwebp', ['-quiet', '-q', '74', '-resize', String(sz.full), '0', tmp, '-o', out(it)]);
  execFileSync('cwebp', ['-quiet', '-q', '70', '-resize', String(sz.thumb), '0', tmp, '-o', out(it, true)]);
  // 登记来源：这张是 Workers AI 画的（以后用 Codex 逐步替换）
  if (!process.argv.includes('--reconvert')) mark(`${it.kind}/${it.id}`, 'workers-ai');
}

if (process.argv.includes('--reconvert')) {
  for (const it of file.items) if (existsSync(`art-src/${it.kind}/${it.id}.jpg`)) convert(it);
  console.log('重新转换完成');
  process.exit(0);
}

let done = 0;
process.on('exit', () => execFileSync('npx', ['tsx', 'scripts/art-manifest.ts'], { stdio: 'inherit' }));
for (const it of todo) {
  try {
    await gen(it);
    console.log(`[${++done}/${todo.length}] ${it.kind}/${it.id}`);
  } catch (e) {
    console.error(String(e));
    if (/quota|limit|4006|neuron/i.test(String(e))) break;
  }
}
