// 龙之塔标签页：没有扫描图，按 DRAGON_TOWER_GRID 的螺旋网格画格子（坐标系 1500 × 1240，16 格：塔底 + 14 格台阶 + 塔顶）。[x0, y0, x1, y1]
// 经典画法是 BoardMap 里的 SVG 徽章；重绘是一张塔顶俯视图（board-art.ts 的 LAYOUT.tower，清单见 scripts/artgen/board-manifest.ts 的 towerSpec）。
import { DRAGON_CHALLENGE_GRID, DRAGON_TOWER_GRID } from '../../data';

export const TOWER_W = 1500;
export const TOWER_H = 1240;
const CW = 290;
const CH = 290;
/** 网格 5 × 4（16 格占 16 个位置：左列下面三格在塔外，(2, 2) 是螺旋中间空出来的塔心） */
export const TOWER_GRID_SIZE: [number, number] = [5, 4];
/** 网格位置 (gx, gy) 的矩形 */
export const towerCellRect = (gx: number, gy: number): [number, number, number, number] => [20 + gx * CW, 30 + gy * CH, 20 + (gx + 1) * CW, 30 + (gy + 1) * CH];
const rects = (grid: Record<string, [number, number]>): Record<string, [number, number, number, number]> => Object.fromEntries(
  Object.entries(grid).map(([id, [gx, gy]]) => [id, towerCellRect(gx, gy)]),
);
/** 覆盖板模式：塔底、塔顶是主版图的 i0 / crown */
export const TOWER_RECTS = rects(DRAGON_TOWER_GRID);
/** 王冠挑战：塔放在主版图旁，塔底 dt0、塔顶 dt15 是独立的格子 */
export const CHALLENGE_TOWER_RECTS = rects(DRAGON_CHALLENGE_GRID);
