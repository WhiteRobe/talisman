// 版图重绘素材的 Codex 生图：读 board-assets.json（由 board-manifest.ts 生成，方案 B），按批次调用 codex-artgen 技能，再后处理。
// 一般经 codex-gen.ts 调用：`npx tsx scripts/artgen/codex-gen.ts --manifest scripts/artgen/board-assets.json [--board main] [--only seg1|seg2|center|frame] [--ids a,b] [--limit N] [--force] [--dry-run]`
// 流程：
//   1. 补齐参考图（board-ref.ts → art-src/board-ref/<版图>/：经典底图去文字框 + 布局示意图，再展开成横条各段 strip-*-<k>.png；主版图另有 center-*.png）。
//   2. 按批次跑 codex-artgen：第一批 = 所有版图的首段（seg1）、中心图、名牌；之后第 k 批 = 所有版图的第 k 段（续画，依赖第 k-1 段）。
//      原图 PNG 暂存到 art-src/board-redraw/<版图>/<id>.png；最终 webp 已存在、或这一段原图已画过的条目跳过，除非 --force。
//      风景横条一段一个 Codex 会话（--batch 1），同一批里并行（--jobs 4）。
//      续画批开跑前，把前一段的末尾贴到新画布左边做续画参考（cont-<候选>.png / cont-<候选>-<k>.png）；
//      闭合环（主版图）的最后一段，右边再贴上第一段的开头，让它两头都接上。
//   3. 后处理（python3 + Pillow）：
//      strip 风景：同一张候选的各段都画好后，缩放到横条尺寸、重叠区渐变拼接（闭合环首尾也渐变），再按 board-strip.ts 的网格弯回原形
//            （重力向外辐射），主版图再把中心图羽化贴到内域，输出成经典底图尺寸的 public/art/board-redraw/<版图>/<候选>.webp，
//            BoardMap 用和经典底图一样的 transform / crop 摆上去；拼好的横条留在暂存目录（<候选>.strip.png）；
//      trim  名牌：用 ui-gen 的抠底脚本去掉白底、按内容裁边。
//      只处理原图比 webp 新的条目，可以重复跑。
//   4. 登记来源（provenance.json 记为 board-redraw/<版图>/<候选或 id>：codex），刷新 src/client/art-manifest.ts 的 ART_BOARD。
// Codex 额度用尽时（codex-artgen 退出码 3）停止后续批次，已画好的照常后处理，退出码 3；重置后用同一条命令重跑即可续画。
// --post-only：不调 Codex，只把 art-src/board-redraw 里已有的原图重新后处理。
import { spawnSync, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadProv, saveProv } from './provenance';
import { POST_PY } from './ui-gen';
import { cropRefs } from './board-ref';
import { contRef, type BoardItem, type BoardKind, type BoardManifest } from './board-manifest';
import { bendMesh, CONT_PY, STITCH_PY, type StitchJob } from './board-strip';

export const STAGE = 'art-src/board-redraw';
export const OUT = 'public/art/board-redraw';
const SKILL = '.agents/skills/codex-artgen/scripts/codex-artgen.mjs';

/** 参数里取一个值（支持 --k v 和 --k=v） */
function take(args: string[], k: string): string | null {
  const i = args.findIndex((a) => a === `--${k}` || a.startsWith(`--${k}=`));
  if (i < 0) return null;
  const a = args[i];
  const v = a.includes('=') ? a.slice(a.indexOf('=') + 1) : args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : 'true';
  args.splice(i, a.includes('=') || v === 'true' ? 1 : 2);
  return v;
}

const stageOf = (it: BoardItem) => `${STAGE}/${it.board}/${it.id}.png`;
/** 横条分段 / 中心图的输出是整张风景候选（各段都画好才有） */
const outOf = (it: BoardItem) => `${OUT}/${it.board}/${it.scene ?? it.id}.webp`;
/** 同一张风景候选的第 n 段 */
const segOf = (m: BoardManifest, it: BoardItem, n: number) => m.items.find((x) => x.board === it.board && x.scene === it.scene && x.seg === n);
/** 拼一张风景候选要的全部原图：各段按顺序，主版图再加中心图 */
const partsOf = (m: BoardManifest, it: BoardItem) => m.items.filter((x) => x.board === it.board && x.scene === it.scene && (x.seg || x.kind === 'center')).sort((a, b) => (a.seg ?? 99) - (b.seg ?? 99));

/** 续画段的参考：前一段末尾（重叠部分）贴在新画布最左边；闭合环的最后一段再把第一段开头贴在最右边 */
function contRefs(m: BoardManifest, items: BoardItem[]): BoardItem[] {
  return items.filter((it) => {
    const st = m.boards[it.board].strip, k = it.seg! - 1, n = st.segs.length;
    const prev = segOf(m, it, it.seg! - 1), first = segOf(m, it, 1);
    if (!prev || !existsSync(stageOf(prev))) { console.error(`${it.board}/${it.id}：前一段还没画，跳过`); return false; }
    const closing = st.closed && k === n - 1;
    if (closing && (!first || !existsSync(stageOf(first)))) { console.error(`${it.board}/${it.id}：第一段还没画，跳过`); return false; }
    const ovL = st.segs[k - 1] + st.segW - st.segs[k];
    const extra = closing ? [stageOf(first!), String(st.segs[k] + st.segW - st.len)] : [];
    execFileSync('python3', ['-I', '-c', CONT_PY, stageOf(prev), contRef(it.board, it.scene!, it.seg), String(st.segW), String(st.padTop + st.t + st.padBot), String(ovL), ...extra], { stdio: 'inherit' });
    return true;
  });
}

/** 把暂存的原图处理成最终 webp；返回处理了几张 */
export function postProcess(m: BoardManifest, pick: (it: BoardItem) => boolean, force = false): number {
  let n = 0;
  const prov = loadProv();
  const done = new Set<string>();
  for (const it of m.items) {
    if (!pick(it)) continue;
    const spec = m.kinds[it.kind];
    const dst = outOf(it);
    if (!spec || done.has(dst)) continue;
    // 横条 / 中心图：同一张候选的所有部分都画好了才拼
    const parts = it.scene ? partsOf(m, it) : [it];
    const srcs = parts.map(stageOf);
    if (!srcs.every((f) => existsSync(f))) continue;
    done.add(dst);
    if (!force && existsSync(dst) && srcs.every((f) => statSync(dst).mtimeMs >= statSync(f).mtimeMs)) continue;
    mkdirSync(`${OUT}/${it.board}`, { recursive: true });
    const fit = it.fit ?? spec.fit, width = it.width ?? spec.width;
    try {
      if (fit === 'strip') {
        const b = m.boards[it.board], st = b.strip;
        const mesh = join(tmpdir(), `board-bend-${process.pid}.json`), job = join(tmpdir(), `board-stitch-${process.pid}.json`);
        writeFileSync(mesh, JSON.stringify(bendMesh(st, b.w, b.h)));
        const segs = parts.filter((x) => x.seg).map(stageOf), center = parts.find((x) => x.kind === 'center');
        const j: StitchJob = {
          segs, starts: st.segs, segW: st.segW, segH: st.padTop + st.t + st.padBot, len: st.len, closed: st.closed, fades: st.fades,
          W: b.w, H: b.h, mesh, dst, quality: spec.quality,
          // 拼好的横条也留一份在暂存目录，方便看接缝
          strip: `${STAGE}/${it.board}/${it.scene}.strip.png`,
          ...(center && b.center ? { center: { src: stageOf(center), rect: b.center.rect, hole: b.center.hole, feather: b.center.feather } } : {}),
        };
        writeFileSync(job, JSON.stringify(j));
        execFileSync('python3', ['-I', '-c', STITCH_PY, job], { stdio: 'inherit' });
      } else {
        execFileSync('python3', ['-I', '-c', POST_PY, stageOf(it), dst, String(width), '1', fit, '', '0', String(spec.quality)], { stdio: 'inherit' });
      }
      prov[`board-redraw/${it.board}/${it.scene ?? it.id}`] = { by: 'codex', at: new Date().toISOString() };
      n++;
    } catch (e) {
      console.error(`${it.board}/${it.scene ?? it.id} 后处理失败：${String(e).slice(0, 160)}`);
    }
  }
  if (n) saveProv(prov);
  return n;
}

/**
 * 生图的批次：首段和中心图互不依赖，第一批一起画，名牌单独一批；之后按段号一批一批续画（第 k 批 = 各版图的第 k 段，都依赖第 k-1 段）。
 * 同一批里的条目并行（--jobs 4），所以多块版图一起跑时各自 seg1 → seg2 → … 按顺序推进。
 */
function waves(m: BoardManifest): { name: string; kind: BoardKind; match: (it: BoardItem) => boolean }[] {
  const maxSeg = Math.max(1, ...m.items.map((x) => x.seg ?? 0));
  return [
    { name: 'seg1 + center', kind: 'seg1' as BoardKind, match: (it: BoardItem) => it.kind === 'seg1' || it.kind === 'center' },
    { name: 'frame', kind: 'frame' as BoardKind, match: (it: BoardItem) => it.kind === 'frame' },
    ...Array.from({ length: maxSeg - 1 }, (_, i) => ({ name: `seg${i + 2}`, kind: 'seg2' as BoardKind, match: (it: BoardItem) => it.kind === 'seg2' && it.seg === i + 2 })),
  ];
}

export function runBoard(argv: string[]): number {
  const args = [...argv];
  const file = take(args, 'manifest')!;
  const board = take(args, 'board');
  const only = take(args, 'only');
  const idsArg = take(args, 'ids');
  const ids = idsArg ? idsArg.split(',') : null;
  const limitArg = take(args, 'limit');
  let left = limitArg ? Number(limitArg) : Infinity;
  const force = take(args, 'force') !== null;
  const dry = take(args, 'dry-run') !== null;
  const postOnly = take(args, 'post-only') !== null;
  const m = JSON.parse(readFileSync(file, 'utf8')) as BoardManifest;
  const pick = (it: BoardItem) => (!board || it.board === board) && (!only || it.kind === only) && (!ids || ids.includes(it.id));
  if (only && !(only in m.kinds)) { console.error(`清单里没有类别 ${only}（可选：${Object.keys(m.kinds).join(' / ')}）`); return 1; }

  let status = 0;
  if (!postOnly) {
    const nref = cropRefs(m, false, board);
    if (nref) console.log(`补齐参考图：${nref} 块版图 → art-src/board-ref/`);
    for (const w of waves(m)) {
      const spec = m.kinds[w.kind];
      // 跳过：最终 webp 已有，或者（横条 / 中心图）这一部分的原图已经画过——额度中途用尽时重跑接着画，不重画已画好的段
      const fresh = (it: BoardItem) => force || (!existsSync(outOf(it)) && !(it.scene && existsSync(stageOf(it))));
      let todo = m.items.filter((it) => w.match(it) && pick(it) && fresh(it)).slice(0, left);
      if (w.kind === 'seg2' && !dry) todo = contRefs(m, todo);
      console.log(`\n== ${w.name}：${todo.length} 张待画（输出${spec.width ? `宽 ${spec.width}` : '成经典底图尺寸'}${spec.alpha ? '，抠透明底' : ''}${todo.some((it) => it.ref) ? '，带参考图' : ''}）`);
      if (!todo.length) continue;
      left -= todo.length;
      // 给 codex-artgen 的临时清单：kind 换成版图名（原图按版图分目录），画风拼进每条提示词
      const dir = join(tmpdir(), 'codex-artgen-board');
      mkdirSync(dir, { recursive: true });
      const tmp = join(dir, `${w.name}.json`);
      writeFileSync(tmp, JSON.stringify({ items: todo.map((it) => ({ id: it.id, kind: it.board, aspect: it.aspect, prompt: `${m.kinds[it.kind].style} ${it.prompt}`, ...(it.ref ? { ref: it.ref } : {}), ...(it.refNote ? { refNote: it.refNote } : {}) })) }, null, 1));
      // 风景横条一段一个会话（各带参考图、画幅大）；名牌这类小零件可以几张一批
      const r = spawnSync('node', [SKILL, '--manifest', tmp, '--out-dir', STAGE, '--raw-dir', `${STAGE}/_raw`, '--format', 'raw', '--style-mode', 'none',
        '--negative', m.negative, '--jobs', '4', '--batch', w.kind === 'frame' ? '4' : '1', ...(force ? ['--force'] : []), ...(dry ? ['--dry-run'] : []), ...args], { stdio: 'inherit' });
      status = r.status ?? 1;
      if (status === 3) { console.log('Codex 额度用尽，后面的批次留到额度重置后再画'); break; }
      if (status !== 0) console.error(`${w.name} 这一批没跑完（退出码 ${status}），继续下一批`);
      if (left <= 0) break;
    }
  }
  if (dry) return 0;
  const n = postProcess(m, pick, postOnly && force);
  console.log(`后处理 ${n} 张 → ${OUT}/`);
  spawnSync('npx', ['tsx', 'scripts/art-manifest.ts'], { stdio: 'inherit' });
  return status === 3 ? 3 : status && !postOnly ? status : 0;
}
