// 龙之塔标签页：没有扫描图，按 DRAGON_TOWER_GRID 的螺旋网格画格子（坐标系 1500 × 1240）。[x0, y0, x1, y1]
import { DRAGON_TOWER_GRID } from '../../data';

export const TOWER_W = 1500;
export const TOWER_H = 1240;
const CW = 290;
const CH = 290;
export const TOWER_RECTS: Record<string, [number, number, number, number]> = Object.fromEntries(
  Object.entries(DRAGON_TOWER_GRID).map(([id, [gx, gy]]) => [id, [20 + gx * CW, 30 + gy * CH, 20 + (gx + 1) * CW, 30 + (gy + 1) * CH]]),
);
