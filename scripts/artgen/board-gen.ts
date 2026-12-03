// 版图重绘素材的 Codex 生图：读 board-assets.json（由 board-manifest.ts 生成，方案 B），按类别分别调用 codex-artgen 技能，再后处理。
// 一般经 codex-gen.ts 调用：`npx tsx scripts/artgen/codex-gen.ts --manifest scripts/artgen/board-assets.json [--board woodland] [--only seg1|seg2|frame] [--ids a,b] [--limit N] [--force] [--dry-run]`
// 流程：
//   1. 补齐参考图（board-ref.ts → art-src/board-ref/<版图>/：经典底图去文字框 + 布局示意图，再展开成横条两段 strip-*-1/2.png）。
//   2. 每个类别（seg1 → seg2 → frame）单独跑一次 codex-artgen，原图 PNG 暂存到 art-src/board-redraw/<版图>/<id>.png；
//      最终 webp 已存在的条目跳过，除非 --force。风景横条一段一个 Codex 会话（--batch 1）。
//      seg2 开跑前，把每张候选第一段的末尾贴到新画布左边做续画参考（cont-<候选>.png），第二段照着接着画。
//   3. 后处理（python3 + Pillow）：
//      strip 风景：两段缩放到横条尺寸、重叠区渐变拼接，再按 board-strip.ts 的网格弯回 L 形（重力向外辐射），输出成经典底图尺寸的
//            public/art/board-redraw/<版图>/<候选>.webp，BoardMap 用和经典底图一样的 transform / crop 摆上去；拼好的横条留在暂存目录（<候选>.strip.png）；
//      trim  名牌：用 ui-gen 的抠底脚本去掉白底、按内容裁边。
//      只处理原图比 webp 新的条目，可以重复跑。
//   4. 登记来源（provenance.json 记为 board-redraw/<版图>/<候选或 id>：codex），刷新 src/client/art-manifest.ts 的 ART_BOARD。
// Codex 额度用尽时（codex-artgen 退出码 3）停止后续类别，已画好的照常后处理，退出码 3；重置后用同一条命令重跑即可续画。
// --post-only：不调 Codex，只把 art-src/board-redraw 里已有的原图重新后处理。
import { spawnSync, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadProv, saveProv } from './provenance';
import { POST_PY } from './ui-gen';
import { cropRefs } from './board-ref';
import { contRef, type BoardItem, type BoardManifest } from './board-manifest';
import { bendMesh, CONT_PY, STITCH_PY } from './board-strip';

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
/** 横条分段的输出是整张风景候选（两段拼好才有） */
const outOf = (it: BoardItem) => `${OUT}/${it.board}/${it.scene ?? it.id}.webp`;
/** 同一张风景候选的第一段 */
const firstSeg = (m: BoardManifest, it: BoardItem) => m.items.find((x) => x.scene === it.scene && x.seg === 1)!;

/** 第二段的续画参考：第一段末尾（重叠部分）贴在新画布最左边 */
function contRefs(m: BoardManifest, items: BoardItem[]): BoardItem[] {
  return items.filter((it) => {
    const a = stageOf(firstSeg(m, it)), st = m.boards[it.board].strip;
    if (!existsSync(a)) { console.error(`${it.id}：第一段还没画，跳过`); return false; }
    execFileSync('python3', ['-I', '-c', CONT_PY, a, contRef(it.board, it.scene!), String(st.segW), String(st.padTop + st.t + st.padBot), String(st.segW - st.segs[1])], { stdio: 'inherit' });
    return true;
  });
}

/** 把暂存的原图处理成最终 webp；返回处理了几张 */
export function postProcess(m: BoardManifest, pick: (it: BoardItem) => boolean, force = false): number {
  let n = 0;
  const prov = loadProv();
  for (const it of m.items) {
    if (!pick(it)) continue;
    const spec = m.kinds[it.kind];
    const src = stageOf(it), dst = outOf(it);
    if (!spec || !existsSync(src)) continue;
    // 横条：第二段处理时连同第一段一起拼
    const srcs = it.seg ? (it.seg === 2 ? [stageOf(firstSeg(m, it)), src] : []) : [src];
    if (!srcs.length || !srcs.every((f) => existsSync(f))) continue;
    if (!force && existsSync(dst) && srcs.every((f) => statSync(dst).mtimeMs >= statSync(f).mtimeMs)) continue;
    mkdirSync(`${OUT}/${it.board}`, { recursive: true });
    const fit = it.fit ?? spec.fit, width = it.width ?? spec.width;
    try {
      if (fit === 'strip') {
        const b = m.boards[it.board], st = b.strip;
        const mesh = join(tmpdir(), `board-bend-${process.pid}.json`);
        writeFileSync(mesh, JSON.stringify(bendMesh(st, b.w, b.h)));
        // 拼好的横条也留一份在暂存目录，方便看接缝
        execFileSync('python3', ['-I', '-c', STITCH_PY, srcs[0], srcs[1], dst, ...[st.segW, st.padTop + st.t + st.padBot, st.len, st.segs[1], st.fade[0], st.fade[1], b.w, b.h].map(String), mesh, String(spec.quality), `${STAGE}/${it.board}/${it.scene}.strip.png`], { stdio: 'inherit' });
      } else {
        execFileSync('python3', ['-I', '-c', POST_PY, src, dst, String(width), '1', fit, '', '0', String(spec.quality)], { stdio: 'inherit' });
      }
      prov[`board-redraw/${it.board}/${it.scene ?? it.id}`] = { by: 'codex', at: new Date().toISOString() };
      n++;
    } catch (e) {
      console.error(`${it.board}/${it.id} 后处理失败：${String(e).slice(0, 160)}`);
    }
  }
  if (n) saveProv(prov);
  return n;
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
  const kinds = (Object.keys(m.kinds) as BoardItem['kind'][]).filter((k) => !only || k === only);
  if (only && !kinds.length) { console.error(`清单里没有类别 ${only}（可选：${Object.keys(m.kinds).join(' / ')}）`); return 1; }

  let status = 0;
  if (!postOnly) {
    const nref = cropRefs(m, false, board);
    if (nref) console.log(`补齐参考图：${nref} 块版图 → art-src/board-ref/`);
    for (const kind of kinds) {
      const spec = m.kinds[kind];
      let todo = m.items.filter((it) => it.kind === kind && pick(it) && (force || !existsSync(outOf(it)))).slice(0, left);
      if (kind === 'seg2' && !dry) todo = contRefs(m, todo);
      console.log(`\n== ${kind}：${todo.length} 张待画（输出${spec.width ? `宽 ${spec.width}` : '成经典底图尺寸'}${spec.alpha ? '，抠透明底' : ''}${todo.some((it) => it.ref) ? '，带参考图' : ''}）`);
      if (!todo.length) continue;
      left -= todo.length;
      // 给 codex-artgen 的临时清单：kind 换成版图名（原图按版图分目录），画风拼进每条提示词
      const dir = join(tmpdir(), 'codex-artgen-board');
      mkdirSync(dir, { recursive: true });
      const tmp = join(dir, `${kind}.json`);
      writeFileSync(tmp, JSON.stringify({ items: todo.map((it) => ({ id: it.id, kind: it.board, aspect: it.aspect, prompt: `${spec.style} ${it.prompt}`, ...(it.ref ? { ref: it.ref } : {}), ...(it.refNote ? { refNote: it.refNote } : {}) })) }, null, 1));
      // 风景横条一段一个会话（各带参考图、画幅大）；名牌这类小零件可以几张一批
      const r = spawnSync('node', [SKILL, '--manifest', tmp, '--out-dir', STAGE, '--raw-dir', `${STAGE}/_raw`, '--format', 'raw', '--style-mode', 'none',
        '--negative', m.negative, '--jobs', '4', '--batch', kind === 'frame' ? '4' : '1', ...(force ? ['--force'] : []), ...(dry ? ['--dry-run'] : []), ...args], { stdio: 'inherit' });
      status = r.status ?? 1;
      if (status === 3) { console.log('Codex 额度用尽，后面的类别留到额度重置后再画'); break; }
      if (status !== 0) console.error(`${kind} 这一类没跑完（退出码 ${status}），继续下一类`);
      if (left <= 0) break;
    }
  }
  if (dry) return 0;
  const n = postProcess(m, pick, postOnly && force);
  console.log(`后处理 ${n} 张 → ${OUT}/`);
  spawnSync('npx', ['tsx', 'scripts/art-manifest.ts'], { stdio: 'inherit' });
  return status === 3 ? 3 : status && !postOnly ? status : 0;
}
