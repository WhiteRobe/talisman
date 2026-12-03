// 林地版图上每一格的位置（坐标系 1550 × 1365，与 woodland.webp 一致）。[x0, y0, x1, y1]
// 扫描图是 L 形：右侧三列竖臂（每格插画在左、竖排文字框在右），下方三排横带（文字框在下）；左上角空白。
// 坐标按扫描图上印的格间细线（gutter）逐条量出，相邻格共用边界、互不重叠。
// 拐角格（妖精环 w4、沼泽地 w14、秘境幽谷 w24）本身是 L 形，这里取竖向那一段（面积最大的内接矩形，
// 含完整竖排标题框和大部分插画）；L 形伸进横带的那一小块不纳入，避免与相邻格重叠。
export const WOODLAND_W = 1550;
export const WOODLAND_H = 1365;

type R = [number, number, number, number];
/** 左上角的空白区（全景里被主版图盖住；单看林地时透出变暗的主版图） */
export const WOODLAND_HOLE: R = [0, 0, 916, 751];
/** 扫描图去掉四周黑边后的范围（拼接处不留黑缝）；重绘风景图按同一范围裁切 */
export const WOODLAND_CONTENT: R = [0, 1, 1514, 1349];
// 竖臂的三列与行（第 1 列最靠内，入口在其顶端）
const C1: [number, number] = [916, 1119];
const C2: [number, number] = [1119, 1313];
const C3: [number, number] = [1313, 1514];
const ROW = [1, 218, 434, 650, 865, 1070];
// 横带的三排（上排顶边 = 左上空白区下沿；各排下沿 = 文字框底边）
const TOP: [number, number] = [751, 955];
const MID: [number, number] = [955, 1150];
const BOT: [number, number] = [1150, 1349];
// 横带上排 / 中排 / 底排的列分隔（自左向右）
const TX = [16, 235, 445, 655, 864];
const MX = [16, 235, 445, 655, 864, 1052];
const BX = [16, 352, 564, 864, 1052, 1252];
const v = (x: [number, number], i: number): R => [x[0], ROW[i], x[1], ROW[i + 1]];
const h = (xs: number[], i: number, y: [number, number]): R => [xs[i], y[0], xs[i + 1], y[1]];

export const WOODLAND_RECTS: Record<string, R> = {
  // 第 1 列（入口往下，到拐角妖精环）
  w1: v(C1, 0), w2: v(C1, 1), w3: v(C1, 2), w4: [C1[0], ROW[3], C1[1], TOP[1]],
  // 横带上排（往左）
  w5: h(TX, 3, TOP), w6: h(TX, 2, TOP), w7: h(TX, 1, TOP), w8: h(TX, 0, TOP),
  // 横带中排（往右，到拐角沼泽地）
  w9: h(MX, 0, MID), w10: h(MX, 1, MID), w11: h(MX, 2, MID), w12: h(MX, 3, MID), w13: h(MX, 4, MID),
  w14: [C2[0], ROW[4], C2[1], MID[1]],
  // 第 2 列（往上）
  w15: v(C2, 3), w16: v(C2, 2), w17: v(C2, 1), w18: v(C2, 0),
  // 第 3 列（往下，到拐角秘境幽谷）
  w19: v(C3, 0), w20: v(C3, 1), w21: v(C3, 2), w22: v(C3, 3), w23: v(C3, 4), w24: [C3[0], ROW[5], C3[1], BOT[1]],
  // 底排（往左到天命之约）
  w25: h(BX, 4, BOT), w26: h(BX, 3, BOT), w27: h(BX, 2, BOT), w28: h(BX, 1, BOT), w29: h(BX, 0, BOT),
};

/** L 形拐角格伸出去的那一截（单个矩形框不住），点这里也算这一格 */
export const WOODLAND_EXTRA: Record<string, [number, number, number, number][]> = { w4: [[864, 751, 916, 955]], w14: [[1052, 955, 1119, 1150]], w24: [[1252, 1150, 1313, 1349]] };
