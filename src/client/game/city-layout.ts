// 城市版图上每一格的位置（坐标系 1600 × 1425，与 city.webp 一致）。[x0, y0, x1, y1]
// 扫描图是 L 形：右侧竖臂（外排街道、内排街道、商店列），底部横臂（上排街道、下排街道、商店行），监狱在右下角。
export const CITY_W = 1600;
export const CITY_H = 1425;

type R = [number, number, number, number];
// 右侧竖臂的列与行
const OUT: [number, number] = [970, 1140];
const INN: [number, number] = [1140, 1300];
const SHOP: [number, number] = [1300, 1560];
const ROW = [30, 310, 500, 690, 900, 1130, 1400];
// 底部横臂的列与行
const COL = [60, 360, 540, 720, 900, 1140];
const UP: [number, number] = [790, 980];
const LOW: [number, number] = [980, 1140];
const BOT: [number, number] = [1140, 1400];
const r = (x: [number, number], y0: number, y1: number): R => [x[0], y0, x[1], y1];
const c = (i: number, y: [number, number]): R => [COL[i], y[0], COL[i + 1], y[1]];

export const CITY_RECTS: Record<string, R> = {
  // 外排（城门往上）
  c1: [960, 690, 1140, 980], c2: r(OUT, ROW[2], ROW[3]), c3: r(OUT, ROW[1], ROW[2]), c4: r(OUT, ROW[0], ROW[1]),
  // 内排（往下到市镇广场）
  c5: r(INN, ROW[0], ROW[1]), c6: r(INN, ROW[1], ROW[2]), c7: r(INN, ROW[2], ROW[3]), c8: r(INN, ROW[3], ROW[4]), c9: r(INN, ROW[4], ROW[5]),
  // 下排（往左）
  c10: c(4, LOW), c11: c(3, LOW), c12: c(2, LOW), c13: c(1, LOW), c14: c(0, LOW),
  // 上排（往右回到城门）
  c15: c(0, UP), c16: c(1, UP), c17: c(2, UP), c18: c(3, UP),
  // 商店
  c19: [1140, 1130, 1300, 1400], c20: c(4, BOT), c21: c(3, BOT), c22: c(2, BOT), c23: c(1, BOT), c24: c(0, BOT),
  c25: r(SHOP, ROW[4], ROW[5]), c26: r(SHOP, ROW[3], ROW[4]), c27: r(SHOP, ROW[2], ROW[3]), c28: r(SHOP, ROW[1], ROW[2]), c29: r(SHOP, ROW[0], ROW[1]),
  c30: r(SHOP, ROW[5], ROW[6]),
};
