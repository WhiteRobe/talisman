// 深渊国度标签页：没有扫描图，按 DEEP_REALMS_SPACES 的 4 × 2 网格画格子（桥格各占 2 列）。[x0, y0, x1, y1]
import { DEEP_REALMS_SPACES, DEEP_REALMS_SPAN } from '../../data';

export const DEEP_W = 1500;
export const DEEP_H = 820;
const CW = 360;
const CH = 380;
export const DEEP_RECTS: Record<string, [number, number, number, number]> = Object.fromEntries(
  DEEP_REALMS_SPACES.map((s) => [s.id, [30 + s.gx * CW, 30 + s.gy * CH, 30 + (s.gx + (DEEP_REALMS_SPAN[s.id] ?? 1)) * CW, 30 + (s.gy + 1) * CH]]),
);
