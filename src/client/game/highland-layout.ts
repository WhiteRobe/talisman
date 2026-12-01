// 高地版图上每一格的位置（坐标系 1540 × 1355，与 highland.webp 一致）。[x0, y0, x1, y1]
// 扫描图是 L 形：左侧三列竖臂（每格文字框在左、插画在右），底部三排横带（文字框在下）；右上角空白（x>632, y<763）。
// 坐标按扫描图上印刷的格间分隔线（细深色线）逐条量出，相邻格共用同一条分隔线作边界，互不重叠。
// 拐角格（山脊道 h4、山口 h14、失落之城 h24）本身是 L 形，这里取含竖排标题框和大部分插画的最大矩形，
// L 形伸出去的那一截（底部文字框右端）不算进矩形，以免压到相邻格。
export const HIGHLAND_W = 1540;
export const HIGHLAND_H = 1355;

type R = [number, number, number, number];
// 竖臂的三列与行
const C1: [number, number] = [36, 236];
const C2: [number, number] = [236, 427];
const C3: [number, number] = [427, 632];
const ROW = [1, 215, 433, 648, 864, 1071];
// 横带的三排
const TOP: [number, number] = [763, 956];
const MID: [number, number] = [956, 1147];
const BOT: [number, number] = [1147, 1348];
// 横带上排 / 中排的列（两排分隔线基本对齐，差 1–2px 取中间值）
const BX = [495, 685, 895, 1104, 1315, 1533];
const v = (x: [number, number], i: number): R => [x[0], ROW[i], x[1], ROW[i + 1]];
const h = (i: number, y: [number, number]): R => [BX[i], y[0], BX[i + 1], y[1]];

export const HIGHLAND_RECTS: Record<string, R> = {
  // 第 3 列（入口往下）；山脊道取竖排文字框 + 插画，右缘止于空白区
  h1: v(C3, 0), h2: v(C3, 1), h3: v(C3, 2), h4: [C3[0], ROW[3], C3[1], TOP[1]],
  // 横带上排（往右）；h5 左缘是它和山脊道之间的分隔线
  h5: [686, TOP[0], BX[2], TOP[1]], h6: h(2, TOP), h7: h(3, TOP), h8: h(4, TOP),
  // 横带中排（往左）；山口取竖排文字框 + 插画，右缘止于山脊道竖排文字框
  h9: h(4, MID), h10: h(3, MID), h11: h(2, MID), h12: h(1, MID), h13: h(0, MID), h14: [C2[0], ROW[4], C2[1], MID[1]],
  // 第 2 列（往上）
  h15: v(C2, 3), h16: v(C2, 2), h17: v(C2, 1), h18: v(C2, 0),
  // 第 1 列（往下）；失落之城取竖排文字框 + 插画，右缘止于山口文字框
  h19: v(C1, 0), h20: v(C1, 1), h21: v(C1, 2), h22: v(C1, 3), h23: v(C1, 4), h24: [C1[0], ROW[5], C1[1], BOT[1]],
  // 底排（往右到鹰王之巢）
  h25: [299, BOT[0], 495, BOT[1]], h26: [495, BOT[0], 684, BOT[1]], h27: [684, BOT[0], 990, BOT[1]],
  h28: [990, BOT[0], 1197, BOT[1]], h29: [1197, BOT[0], 1533, BOT[1]],
};

/** L 形拐角格伸出去的那一截（单个矩形框不住），点这里也算这一格 */
export const HIGHLAND_EXTRA: Record<string, [number, number, number, number][]> = { h4: [[632, 763, 686, 956]], h14: [[427, 956, 495, 1147]], h24: [[236, 1147, 299, 1348]] };
