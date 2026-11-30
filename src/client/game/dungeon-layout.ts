// 地下城版图上每一格的位置（坐标系 1550 × 1400，与 dungeon.webp 一致）。[x0, y0, x1, y1]
export const DUNGEON_W = 1550;
export const DUNGEON_H = 1400;

const r = (x0: number, y0: number, x1: number, y1: number): [number, number, number, number] => [x0 * 2, y0 * 2, x1 * 2, y1 * 2];
const A = [15, 118], B = [118, 213], C = [213, 310];
const ROW = [10, 118, 225, 332, 440, 545];

export const DUNGEON_RECTS: Record<string, [number, number, number, number]> = {
  d1: r(C[0], ROW[0], C[1], ROW[1]), d2: r(C[0], ROW[1], C[1], ROW[2]), d3: r(C[0], ROW[2], C[1], ROW[3]),
  d4: r(213, 332, 345, 490),
  d5: r(345, 395, 445, 490), d6: r(445, 395, 550, 490), d7: r(550, 395, 650, 490), d8: r(650, 395, 770, 490),
  d9: r(650, 490, 770, 590), d10: r(550, 490, 650, 590), d11: r(445, 490, 550, 590), d12: r(345, 490, 445, 590), d13: r(245, 490, 345, 590),
  d14: r(118, 440, 245, 590),
  d15: r(B[0], ROW[3], B[1], ROW[4]), d16: r(B[0], ROW[2], B[1], ROW[3]), d17: r(B[0], ROW[1], B[1], ROW[2]), d18: r(B[0], ROW[0], B[1], ROW[1]),
  d19: r(A[0], ROW[0], A[1], ROW[1]), d20: r(A[0], ROW[1], A[1], ROW[2]), d21: r(A[0], ROW[2], A[1], ROW[3]), d22: r(A[0], ROW[3], A[1], ROW[4]), d23: r(A[0], ROW[4], A[1], ROW[5]),
  d24: r(15, 545, 150, 690),
  d25: r(150, 590, 245, 690), d26: r(245, 590, 345, 690), d27: r(345, 590, 495, 690), d28: r(495, 590, 600, 690), d29: r(600, 590, 770, 690),
};
