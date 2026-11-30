// 高地版图上每一格的位置（坐标系 1540 × 1355，与 highland.webp 一致）。[x0, y0, x1, y1]
// 扫描图是 L 形：左侧三列竖臂（每格文字框在左、插画在右），底部三排横带（文字框在下）；右上角空白。
// 拐角格（山脊道 h4、山口 h14、失落之城 h24）本身是 L 形，这里取外接矩形，与相邻格有少量重叠。
export const HIGHLAND_W = 1540;
export const HIGHLAND_H = 1355;

type R = [number, number, number, number];
// 竖臂的三列与行
const C1: [number, number] = [38, 232];
const C2: [number, number] = [232, 425];
const C3: [number, number] = [425, 632];
const ROW = [0, 212, 430, 645, 860, 1075];
// 横带的三排
const TOP: [number, number] = [762, 955];
const MID: [number, number] = [955, 1150];
const BOT: [number, number] = [1150, 1345];
// 横带上排 / 中排的列
const BX = [490, 690, 895, 1105, 1315, 1540];
const v = (x: [number, number], i: number): R => [x[0], ROW[i], x[1], ROW[i + 1]];
const h = (i: number, y: [number, number]): R => [BX[i], y[0], BX[i + 1], y[1]];

export const HIGHLAND_RECTS: Record<string, R> = {
  // 第 3 列（入口往下）
  h1: v(C3, 0), h2: v(C3, 1), h3: v(C3, 2), h4: [425, 645, 690, 955],
  // 横带上排（往右）
  h5: h(1, TOP), h6: h(2, TOP), h7: h(3, TOP), h8: h(4, TOP),
  // 横带中排（往左）
  h9: h(4, MID), h10: h(3, MID), h11: h(2, MID), h12: h(1, MID), h13: h(0, MID), h14: [232, 860, 490, 1150],
  // 第 2 列（往上）
  h15: v(C2, 3), h16: v(C2, 2), h17: v(C2, 1), h18: v(C2, 0),
  // 第 1 列（往下）
  h19: v(C1, 0), h20: v(C1, 1), h21: v(C1, 2), h22: v(C1, 3), h23: v(C1, 4), h24: [38, 1075, 300, 1345],
  // 底排（往右到鹰王之巢）
  h25: [300, BOT[0], 500, BOT[1]], h26: [500, BOT[0], 690, BOT[1]], h27: [690, BOT[0], 990, BOT[1]],
  h28: [990, BOT[0], 1190, BOT[1]], h29: [1190, BOT[0], 1540, BOT[1]],
};
