// 对局开始后、浏览器空闲时，按这一局启用的扩展预取之后会用到的图：各块版图（全景之外单看某块时用的大图）、
// 这一局的卡背、界面图标和标记物。低优先级、同时最多 3 张，不和眼前要画的图抢带宽；取过的图由 Service Worker 缓存。
import type { GameView } from '../../engine/view';
import { ART_UI } from '../art-manifest';
import { whenIdle } from '../lazy';
import { prefs } from '../store';
import { myBoardScene } from '../cosmetics/store';
import { redrawPlan, type RedrawBoard } from './board-art';
import { backUrl } from './CardBack';
import { boardGeometry, CORNERS, type BoardId } from './BoardMap';

const done = new Set<string>();

/** 这一局要预取的图（按先后） */
export function gameArtUrls(view: GameView): string[] {
  const packs = view.options.packs;
  const out: string[] = [];
  // 版图：主版图（全景）和每块启用的扩展版图单看时的底图；重绘风格换成风景和覆盖图
  const boards: BoardId[] = ['main', ...CORNERS.filter((b) => packs.includes(b))];
  if (packs.includes('dragon')) boards.push('tower');
  const redrawn = prefs.value.boardStyle === 'redrawn';
  for (const b of boards) {
    for (const im of boardGeometry(b, 0, packs).imgs) {
      const plan = redrawn && im.board ? redrawPlan(im.board as RedrawBoard, undefined, myBoardScene.value) : null;
      if (plan?.scene) out.push(plan.scene, ...plan.overlays.map((o) => o.href));
      else out.push(im.href);
    }
  }
  // 卡背：冒险、法术和这一局有的牌堆（只取位图，手绘 SVG 是 data URI）
  for (const d of ['adventure', 'spell', ...Object.keys(view.deckCounts)]) out.push(backUrl(d), backUrl(d, true));
  // 界面图标、标记物（每张几 KB）
  for (const k of ART_UI) if (k.startsWith('icons/') || k.startsWith('tokens/')) out.push(`/art/ui/${k}.webp`);
  return [...new Set(out)].filter((u) => u.startsWith('/art/') && !done.has(u));
}

/** 空闲时开始预取（同一张图整个页面生命周期里只取一次） */
export function prefetchGameArt(view: GameView) {
  if (typeof Image === 'undefined') return;
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  if (saveData) return;
  whenIdle(() => {
    const queue = gameArtUrls(view);
    queue.forEach((u) => done.add(u));
    let running = 0;
    const next = () => {
      while (running < 3 && queue.length) {
        const u = queue.shift()!;
        running++;
        void fetchLow(u).then(() => { running--; whenIdle(next, 2000); });
      }
    };
    next();
  }, 5000);
}

/** 低优先级下载一张图（不解码：大图解码后很占内存，等真要画时 LowFirst 再从缓存里解码） */
function fetchLow(u: string): Promise<void> {
  return new Promise((res) => {
    const img = new Image();
    (img as HTMLImageElement & { fetchPriority?: string }).fetchPriority = 'low';
    img.onload = img.onerror = () => res();
    img.src = u;
  });
}
