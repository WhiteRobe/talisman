// 林地版图上每一格的位置（坐标系 1550 × 1365，与 woodland.webp 一致）。[x0, y0, x1, y1]
// 扫描图是 L 形：右侧三列竖臂（每格插画在左、竖排文字框在右），下方三排横带（文字框在下）；左上角空白。
// 拐角格（妖精环 w4、沼泽地 w14、秘境幽谷 w24）本身是 L 形，这里取外接矩形，与相邻格有少量重叠。
export const WOODLAND_W = 1550;
export const WOODLAND_H = 1365;

type R = [number, number, number, number];
// 竖臂的三列与行（第 1 列最靠内，入口在其顶端）
const C1: [number, number] = [915, 1120];
const C2: [number, number] = [1120, 1315];
const C3: [number, number] = [1315, 1515];
const ROW = [0, 215, 430, 645, 860, 1075];
// 横带的三排
const TOP: [number, number] = [750, 955];
const MID: [number, number] = [955, 1150];
const BOT: [number, number] = [1150, 1350];
// 横带上排 / 中排的列分隔（自左向右）
const TX = [15, 235, 435, 655, 845];
const MX = [15, 235, 440, 655, 850, 1050];
const v = (x: [number, number], i: number): R => [x[0], ROW[i], x[1], ROW[i + 1]];
const h = (xs: number[], i: number, y: [number, number]): R => [xs[i], y[0], xs[i + 1], y[1]];

export const WOODLAND_RECTS: Record<string, R> = {
  // 第 1 列（入口往下，到拐角妖精环）
  w1: v(C1, 0), w2: v(C1, 1), w3: v(C1, 2), w4: [845, 645, 1120, 955],
  // 横带上排（往左）
  w5: h(TX, 3, TOP), w6: h(TX, 2, TOP), w7: h(TX, 1, TOP), w8: h(TX, 0, TOP),
  // 横带中排（往右，到拐角沼泽地）
  w9: h(MX, 0, MID), w10: h(MX, 1, MID), w11: h(MX, 2, MID), w12: h(MX, 3, MID), w13: h(MX, 4, MID), w14: [1050, 860, 1315, 1150],
  // 第 2 列（往上）
  w15: v(C2, 3), w16: v(C2, 2), w17: v(C2, 1), w18: v(C2, 0),
  // 第 3 列（往下，到拐角秘境幽谷）
  w19: v(C3, 0), w20: v(C3, 1), w21: v(C3, 2), w22: v(C3, 3), w23: v(C3, 4), w24: [1255, 1075, 1515, 1350],
  // 底排（往左到天命之约）
  w25: [1050, BOT[0], 1255, BOT[1]], w26: [860, BOT[0], 1050, BOT[1]], w27: [560, BOT[0], 860, BOT[1]],
  w28: [350, BOT[0], 560, BOT[1]], w29: [15, BOT[0], 350, BOT[1]],
};
