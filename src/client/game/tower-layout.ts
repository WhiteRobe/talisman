// 龙之塔标签页：没有扫描图，按 DRAGON_TOWER_GRID 的螺旋网格画格子（坐标系 1500 × 1240）。[x0, y0, x1, y1]
import { DRAGON_CHALLENGE_GRID, DRAGON_TOWER_GRID } from '../../data';

export const TOWER_W = 1500;
export const TOWER_H = 1240;
const CW = 290;
const CH = 290;
const rects = (grid: Record<string, [number, number]>): Record<string, [number, number, number, number]> => Object.fromEntries(
  Object.entries(grid).map(([id, [gx, gy]]) => [id, [20 + gx * CW, 30 + gy * CH, 20 + (gx + 1) * CW, 30 + (gy + 1) * CH]]),
);
/** 覆盖板模式：塔底、塔顶是主版图的 i0 / crown */
export const TOWER_RECTS = rects(DRAGON_TOWER_GRID);
/** 王冠挑战：塔放在主版图旁，塔底 dt0、塔顶 dt15 是独立的格子 */
export const CHALLENGE_TOWER_RECTS = rects(DRAGON_CHALLENGE_GRID);
