// 用本机 Codex CLI 的生图功能批量画插画（不占 Workers AI 额度）。
// 用法：在仓库根目录 `npx tsx scripts/artgen/codex-gen.ts [--jobs=4] [--batch=6] [--limit=N] [kind]`
// 每个 Codex 会话一次画 batch 张，jobs 个会话并行；画好的原图转成 art-src/ 里的 jpg，再压成 public/art/ 的 webp。
// 中断后重跑会跳过已经有 webp 的条目。
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { execFile, execFileSync } from 'node:child_process';

/** 跑一次 codex exec；stdin 要关掉，否则它会一直等管道里的输入 */
function run(cmd: string, args: string[], opts: { timeout: number }) {
  return new Promise<void>((resolve, reject) => {
    const c = execFile(cmd, args, { maxBuffer: 64 << 20, timeout: opts.timeout }, (err) => (err ? reject(err) : resolve()));
    c.stdin?.end();
  });
}
interface Item { kind: string; id: string; prompt: string; w: number; h: number }
const file = JSON.parse(readFileSync('scripts/artgen/prompts.json', 'utf8')) as { items: Item[] };
const arg = (k: string, d: number) => Number(process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d);
const JOBS = arg('jobs', 4), BATCH = arg('batch', 6), LIMIT = arg('limit', Infinity);
const only = process.argv.slice(2).find((a) => !a.startsWith('--'));
const SIZE: Record<string, { full: number; thumb: number }> = { characters: { full: 512, thumb: 160 }, cards: { full: 480, thumb: 200 } };
const out = (it: Item, thumb = false) => `public/art/${it.kind}/${it.id}${thumb ? '.t' : ''}.webp`;
const todo = file.items.filter((it) => (!only || it.kind === only) && !existsSync(out(it))).slice(0, LIMIT);
console.log(`待生成 ${todo.length} 张，${JOBS} 路并行，每批 ${BATCH} 张`);

/** 原图（png）→ art-src 的 jpg → 裁白边 → 正式图和缩略图 */
function convert(it: Item, png: string) {
  mkdirSync(`art-src/${it.kind}`, { recursive: true });
  mkdirSync(`public/art/${it.kind}`, { recursive: true });
  const raw = `art-src/${it.kind}/${it.id}.jpg`;
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '90', png, '--out', raw], { stdio: 'ignore' });
  const tmp = `art-src/${it.kind}/${it.id}.trim.png`;
  execFileSync('python3', ['-I', 'scripts/artgen/trim.py', raw, tmp]);
  const sz = SIZE[it.kind] ?? { full: 480, thumb: 160 };
  execFileSync('cwebp', ['-quiet', '-q', '74', '-resize', String(sz.full), '0', tmp, '-o', out(it)]);
  execFileSync('cwebp', ['-quiet', '-q', '70', '-resize', String(sz.thumb), '0', tmp, '-o', out(it, true)]);
}

async function batch(items: Item[], n: number) {
  const dir = `/tmp/codex-artgen/b${n}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const list = items.map((it, i) => `${i + 1}. ${it.id}.png — ${it.w >= it.h ? 'landscape 4:3' : 'portrait 3:4'}. Prompt: ${it.prompt}`).join('\n');
  const prompt = `Use your image generation tool to create ${items.length} separate images and save each one in the current directory with exactly the given file name. Do not add any text, letters, borders or watermarks to the images. Keep all images in the same painterly 1990s fantasy board game card style.\n${list}\nAfter saving, just list the file names.`;
  try {
    await run('codex', ['exec', '--skip-git-repo-check', '-s', 'workspace-write', '-C', dir, prompt], { timeout: 30 * 60 * 1000 });
  } catch (e) {
    console.error(`批次 ${n} 出错：${String(e).slice(0, 200)}`);
  }
  const files = new Set(readdirSync(dir));
  let ok = 0;
  for (const it of items) {
    if (!files.has(`${it.id}.png`)) continue;
    try {
      convert(it, `${dir}/${it.id}.png`);
      ok++;
    } catch (e) {
      console.error(`${it.id} 转换失败：${String(e).slice(0, 120)}`);
    }
  }
  return ok;
}

const batches: Item[][] = [];
for (let i = 0; i < todo.length; i += BATCH) batches.push(todo.slice(i, i + BATCH));
let next = 0, done = 0, finished = 0;
const t0 = Date.now();
async function worker() {
  while (next < batches.length) {
    const n = next++;
    done += await batch(batches[n], n);
    finished++;
    const min = (Date.now() - t0) / 60000;
    console.log(`[批次 ${finished}/${batches.length}] 已完成 ${done} 张，用时 ${min.toFixed(1)} 分钟`);
    // 每 5 批刷新一次插画清单，部署时就能用上已经画好的图
    if (finished % 5 === 0) execFileSync('npx', ['tsx', 'scripts/art-manifest.ts'], { stdio: 'ignore' });
  }
}
await Promise.all(Array.from({ length: JOBS }, worker));
execFileSync('npx', ['tsx', 'scripts/art-manifest.ts'], { stdio: 'inherit' });
console.log(`全部结束：新增 ${done} 张`);
