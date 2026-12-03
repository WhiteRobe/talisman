#!/usr/bin/env node
// 用本机 Codex CLI（codex exec 的生图工具）批量生成美术资源。无第三方依赖，Node 18+。
// 参数说明见同目录上一级的 SKILL.md；`node codex-artgen.mjs --help` 也会打印。
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, copyFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

// ---------------- 参数 ----------------
const argv = process.argv.slice(2);
const flags = {};
const positional = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith('--')) { positional.push(a); continue; }
  const [k, v] = a.slice(2).split(/=(.*)/s);
  if (v !== undefined) flags[k] = v;
  else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) flags[k] = argv[++i];
  else flags[k] = true;
}
const HELP = `codex-artgen —— 用 Codex CLI 批量生图

输入（二选一）：
  --manifest <file.json>   条目列表：{ "style"?: "...", "items": [{ "id", "prompt", "aspect"?, "kind"?, "out"?, "w"?, "h"?, "ref"?, "refNote"? }] }
  --prompt "<文字>" --id <名字>   只画一张
  --ref <图片>[,<图片>]     参考图（单张模式；清单里用条目的 ref 字段），用 codex exec -i 附给 Codex：
                           参考它的构图和地标，画风统一成 --style，画面里不出现任何文字
画风与提示词：
  --style "<文字>" | --style-file <file>   通用画风描述（不给则用 manifest.style）
  --style-mode prepend|append|none         画风拼在提示词前 / 后 / 不拼（默认 prepend；提示词里已包含画风时自动跳过）
  --negative "<文字>"                       追加的禁止项（默认 "no text, no letters, no border, no watermark"）
  --aspect 4:3|3:4|1:1|16:9|9:16           默认画幅（条目里的 aspect 或 w/h 优先）
  --extra "<文字>"                           追加给 Codex 的额外要求（例如统一的光照、配色）
输出：
  --out-dir <dir>          输出根目录（默认 ./art-out）；条目有 kind 时放到 <out-dir>/<kind>/
  --raw-dir <dir>          原图保存目录（默认 <out-dir>/_raw）
  --format webp|png|jpg|raw  输出格式（默认 webp；raw = 只保留原图）
  --width <px>             输出宽度，等比缩放（默认 0 = 不缩放）
  --kind-width a:512,b:480 按 kind 指定宽度
  --thumb-width <px>       额外生成缩略图 <id>.t.<ext>（默认 0 = 不生成）
  --kind-thumb a:160,b:200 按 kind 指定缩略图宽度
  --quality <1-100>        有损压缩质量（默认 80）
  --trim-white             裁掉四周的白边 / 纯色边（需要 python3 + PIL）
调度：
  --jobs <n>               并行的 Codex 会话数（默认 3）
  --batch <n>              每个会话画几张（默认 6）
  --limit <n>  --only <kind>  --ids a,b,c   只处理一部分
  --force                  已有输出也重画
  --force-before <时间>     配合 --force：只重画输出文件早于这个时间（ISO，如 2026-12-03T20:00）的条目，
                           这样强制重画的命令被打断后重跑，已经重画过的不会再画一遍
  --model <name>           传给 codex exec -m
  --timeout-min <n>        单个会话超时分钟数（默认 30）
  --codex-args "<...>"     额外传给 codex exec 的参数（空格分隔）
  --after "<shell 命令>"    全部结束后执行（例如刷新资源清单）
  --dry-run                只打印分批计划，不调用 Codex
退出码：0 完成；3 额度用尽（会打印重置时间）；1 参数错误。`;
if (flags.help || flags.h) { console.log(HELP); process.exit(0); }

const num = (k, d) => (flags[k] === undefined ? d : Number(flags[k]));
const JOBS = num('jobs', 3), BATCH = num('batch', 6), LIMIT = num('limit', Infinity);
const QUALITY = num('quality', 80), WIDTH = num('width', 0), THUMB = num('thumb-width', 0);
const TIMEOUT = num('timeout-min', 30) * 60 * 1000;
const FORMAT = String(flags.format ?? 'webp');
const OUT = resolve(String(flags['out-dir'] ?? 'art-out'));
const RAW = resolve(String(flags['raw-dir'] ?? join(OUT, '_raw')));
const kindMap = (k) => Object.fromEntries(String(flags[k] ?? '').split(',').filter(Boolean).map((x) => { const [a, b] = x.split(':'); return [a, Number(b)]; }));
const KIND_T = kindMap('kind-thumb');
const KIND_W = Object.fromEntries(String(flags['kind-width'] ?? '').split(',').filter(Boolean).map((x) => { const [k, v] = x.split(':'); return [k, Number(v)]; }));

let manifest = { items: [] };
if (flags.manifest) manifest = JSON.parse(readFileSync(String(flags.manifest), 'utf8'));
else if (flags.prompt && flags.id) manifest = { items: [{ id: String(flags.id), prompt: String(flags.prompt), ...(flags.ref ? { ref: String(flags.ref).split(',') } : {}) }] };
else { console.error('需要 --manifest，或者 --prompt 加 --id。--help 查看说明'); process.exit(1); }

const STYLE = flags['style-file'] ? readFileSync(String(flags['style-file']), 'utf8').trim() : String(flags.style ?? manifest.style ?? '').trim();
const STYLE_MODE = String(flags['style-mode'] ?? 'prepend');
const NEG = String(flags.negative ?? 'no text, no letters, no border, no watermark');
const DEF_ASPECT = String(flags.aspect ?? '4:3');
const EXTRA = flags.extra ? String(flags.extra) : '';
const ext = FORMAT === 'raw' ? 'png' : FORMAT;

const aspectOf = (it) => it.aspect ?? (it.w && it.h ? (it.w > it.h * 1.2 ? '4:3' : it.h > it.w * 1.2 ? '3:4' : '1:1') : DEF_ASPECT);
const outPath = (it, thumb = false) => it.out ? resolve(it.out + (thumb ? '.t' : '') + '.' + ext) : join(OUT, it.kind ?? '', `${it.id}${thumb ? '.t' : ''}.${ext}`);
const rawPath = (it) => join(RAW, it.kind ?? '', `${it.id}.png`);
/** 条目的参考图（ref 可以是一个路径或路径数组，相对当前目录）；找不到的文件跳过并提示 */
const refsOf = (it) => [it.ref ?? []].flat().map((f) => resolve(String(f))).filter((f) => existsSync(f) || (console.error(`${it.id} 的参考图 ${f} 不存在，按无参考图画`), false));
const promptOf = (it) => {
  let p = String(it.prompt).trim();
  if (STYLE && STYLE_MODE !== 'none' && !p.includes(STYLE.slice(0, 40))) p = STYLE_MODE === 'append' ? `${p} ${STYLE}` : `${STYLE} ${p}`;
  if (NEG && !p.toLowerCase().includes(NEG.toLowerCase().slice(0, 12))) p += ` ${NEG}.`;
  return p;
};

const ids = flags.ids ? String(flags.ids).split(',') : null;
const FORCE_BEFORE = flags['force-before'] ? Date.parse(String(flags['force-before'])) : NaN;
if (flags['force-before'] && Number.isNaN(FORCE_BEFORE)) { console.error(`--force-before 不是合法时间：${flags['force-before']}`); process.exit(1); }
/** 要不要画：没有输出就画；--force 时重画，但有 --force-before 时输出比它新的算已经重画过 */
const needs = (it) => {
  const f = outPath(it);
  if (!existsSync(f)) return true;
  if (!flags.force) return false;
  return Number.isNaN(FORCE_BEFORE) || statSync(f).mtimeMs < FORCE_BEFORE;
};
const todo = manifest.items
  .filter((it) => (!flags.only || it.kind === flags.only) && (!ids || ids.includes(it.id)))
  .filter(needs)
  .slice(0, LIMIT);
const batches = [];
for (let i = 0; i < todo.length; i += BATCH) batches.push(todo.slice(i, i + BATCH));
console.log(`待生成 ${todo.length} 张：${batches.length} 批，${JOBS} 路并行，每批 ${BATCH} 张 → ${FORMAT}${WIDTH ? ` ${WIDTH}px` : ''}${THUMB || Object.keys(KIND_T).length ? ' + 缩略图' : ''}`);
if (flags['dry-run']) {
  batches.forEach((b, i) => console.log(`#${i}`, b.map((x) => `${x.kind ? x.kind + '/' : ''}${x.id}(${aspectOf(x)}${x.ref ? `+参考图${refsOf(x).length}` : ''})`).join(', ')));
  process.exit(0);
}

// ---------------- 后处理 ----------------
const has = (cmd) => { try { execFileSync('which', [cmd], { stdio: 'ignore' }); return true; } catch { return false; } };
const HAS_CWEBP = has('cwebp'), HAS_SIPS = has('sips'), HAS_PY = has('python3');
const TRIM_PY = `import sys\nfrom PIL import Image, ImageChops\nim=Image.open(sys.argv[1]).convert('RGB')\nbg=Image.new('RGB',im.size,im.getpixel((0,0)))\nd=ImageChops.difference(im,bg).convert('L').point(lambda v:255 if v>24 else 0)\nb=d.getbbox()\n(im.crop(b) if b and (b[2]-b[0])*(b[3]-b[1])>im.size[0]*im.size[1]*0.5 else im).save(sys.argv[2])`;

function encode(src, dst, width) {
  mkdirSync(dirname(dst), { recursive: true });
  if (FORMAT === 'raw' || (FORMAT === 'png' && !width)) return copyFileSync(src, dst);
  if (FORMAT === 'webp' && HAS_CWEBP) return execFileSync('cwebp', ['-quiet', '-q', String(QUALITY), ...(width ? ['-resize', String(width), '0'] : []), src, '-o', dst]);
  if (HAS_SIPS) {
    const fmt = FORMAT === 'jpg' ? 'jpeg' : FORMAT;
    return execFileSync('sips', ['-s', 'format', fmt, '-s', 'formatOptions', String(QUALITY), ...(width ? ['--resampleWidth', String(width)] : []), src, '--out', dst], { stdio: 'ignore' });
  }
  if (HAS_PY) return execFileSync('python3', ['-I', '-c', `import sys\nfrom PIL import Image\nim=Image.open(sys.argv[1]).convert('RGB')\nw=int(sys.argv[3])\nif w: im=im.resize((w, round(im.size[1]*w/im.size[0])), Image.LANCZOS)\nim.save(sys.argv[2], quality=int(sys.argv[4]))`, src, dst, String(width || 0), String(QUALITY)]);
  throw new Error(`没有可用的转换工具（cwebp / sips / python3+PIL），可改用 --format raw`);
}

function finish(it, png) {
  const raw = rawPath(it);
  mkdirSync(dirname(raw), { recursive: true });
  copyFileSync(png, raw);
  let src = raw;
  if (flags['trim-white'] && HAS_PY) {
    const t = raw.replace(/\.png$/, '.trim.png');
    execFileSync('python3', ['-I', '-c', TRIM_PY, raw, t]);
    src = t;
  }
  const w = KIND_W[it.kind] ?? WIDTH;
  encode(src, outPath(it), w);
  const tw = KIND_T[it.kind] ?? THUMB;
  if (tw) encode(src, outPath(it, true), tw);
}

// ---------------- 调用 Codex ----------------
let exhausted = null;
function codex(dir, prompt, images = []) {
  const args = ['exec', '--skip-git-repo-check', '-s', 'workspace-write', '-C', dir];
  if (flags.model) args.push('-m', String(flags.model));
  if (flags['codex-args']) args.push(...String(flags['codex-args']).split(' ').filter(Boolean));
  // 参考图：每张一个 -i；-i 能吃多个值，所以提示词前面要用 -- 隔开
  for (const f of images) args.push('-i', f);
  args.push('--', prompt);
  return new Promise((res) => {
    const c = execFile('codex', args, { maxBuffer: 64 << 20, timeout: TIMEOUT }, (err, stdout, stderr) => res({ err, text: `${stdout}\n${stderr}` }));
    c.stdin?.end(); // 不关 stdin 的话 codex exec 会一直等管道输入
  });
}

async function runBatch(items, n) {
  const dir = join(tmpdir(), 'codex-artgen', `${process.pid}-b${n}`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  // 参考图按条目顺序附上（第 k 张附件），同时复制一份到工作目录（ref-<id>-<n>.png），方便 Codex 打开细看
  const images = [];
  const refNote = (it) => {
    const fs = refsOf(it);
    if (!fs.length) return '';
    const nos = fs.map((f, j) => { images.push(f); copyFileSync(f, join(dir, `ref-${it.id}-${j + 1}.png`)); return `#${images.length}`; });
    // 条目自带说明（refNote）：{1} {2}… 换成第几张附件和工作目录里的副本名，各张参考图分别交代用途
    if (typeof it.refNote === 'string') return ' ' + it.refNote.replace(/\{(\d+)\}/g, (m, k) => (nos[k - 1] ? `attached image ${nos[k - 1]} (ref-${it.id}-${k}.png)` : m));
    return ` Reference: attached image ${nos.join(' and ')} (also saved here as ${fs.map((_, j) => `ref-${it.id}-${j + 1}.png`).join(', ')}) shows the original version of this subject — keep its composition, layout and key landmarks, but repaint it completely in the art style described above so it matches the rest of this project's illustrations; ignore any text, labels, text boxes, parchment panels or borders in the reference and never reproduce them — the new image must contain no text at all.`;
  };
  // 条目都自带参考图说明（refNote）时，参考图的用法以各条说明为准（例如“画同一个人物”），不加“只参考构图、别学画风”的总说明
  const ownNotes = items.every((it) => !it.ref || typeof it.refNote === 'string');
  const list = items.map((it, i) => `${i + 1}. File name: ${it.id}.png — aspect ratio ${aspectOf(it)}. Prompt: ${promptOf(it)}${refNote(it)}`).join('\n');
  const prompt = `Use your image generation tool to create ${items.length} separate images, one per item below, and save each into the current directory with exactly the given file name (PNG). Never put text, letters, captions, borders or watermarks inside the images.${STYLE ? ' Keep every image in one consistent art style.' : ''}${images.length ? (ownNotes ? ' Some items come with attached reference images: use each one exactly as that item\'s reference note says, and never copy any text from them.' : ' Some items come with an attached reference image: use it only as a guide for composition and landmarks, never copy its art style or any of its text.') : ''}${EXTRA ? ' ' + EXTRA : ''}\n${list}\nAfter saving, only list the saved file names.`;
  const { err, text } = await codex(dir, prompt, images);
  const limit = /usage limit|rate limit|quota/i.test(text);
  if (limit) {
    const at = text.match(/\\?"resets_at\\?":\s*(\d+)/)?.[1];
    exhausted = (text.match(/try again at ([^.\n]+)/i) ?? [])[1] ?? (at ? new Date(+at * 1000).toLocaleString() : '未知');
    // 保留原始输出，方便查是哪种额度（对话额度 / 生图额度）用完了
    writeFileSync(join(tmpdir(), 'codex-artgen-limit.txt'), text);
  }
  else if (err) console.error(`批次 ${n} 出错：${String(err).split('\n')[0].slice(0, 160)}`);
  let ok = 0;
  const files = new Set(existsSync(dir) ? readdirSync(dir) : []);
  for (const it of items) {
    const f = join(dir, `${it.id}.png`);
    if (!files.has(`${it.id}.png`) || statSync(f).size < 10_000) continue;
    try { finish(it, f); ok++; } catch (e) { console.error(`${it.id} 后处理失败：${String(e).slice(0, 160)}`); }
  }
  rmSync(dir, { recursive: true, force: true });
  return ok;
}

let next = 0, made = 0, finished = 0;
const t0 = Date.now();
async function worker() {
  while (next < batches.length && !exhausted) {
    const n = next++;
    const ok = await runBatch(batches[n], n);
    made += ok;
    finished++;
    console.log(`[批次 ${finished}/${batches.length}] +${ok}，累计 ${made} 张，用时 ${((Date.now() - t0) / 60000).toFixed(1)} 分钟`);
  }
}
await Promise.all(Array.from({ length: Math.max(1, JOBS) }, worker));
const left = todo.length - made;
writeFileSync(join(tmpdir(), 'codex-artgen-last.json'), JSON.stringify({ made, left, exhausted, at: new Date().toISOString() }));
if (flags.after) { try { execFileSync('sh', ['-c', String(flags.after)], { stdio: 'inherit' }); } catch (e) { console.error(`--after 执行失败：${e}`); } }
if (exhausted) {
  console.log(`Codex 额度用尽：本次新增 ${made} 张，还剩 ${left} 张。额度重置时间：${exhausted}`);
  process.exit(3);
}
console.log(`全部结束：新增 ${made} 张${left ? `，${left} 张未成功（重跑会自动补）` : ''}`);
