// 版图镜头：跟随模式聚焦正在操作的角色；锁定模式由玩家自己缩放、拖动，位置固定不变
import { useEffect, useRef, useState } from 'preact/hooks';
import { prefs } from '../store';

/** 视口（版图坐标）：宽高比永远和整张版图一致 */
export type Cam = { x: number; y: number; w: number; h: number };
/** 锁定时记下的镜头：放大倍数 + 中心点 */
export type CamLock = { z: number; cx: number; cy: number };
type Rect = [number, number, number, number];

/** 最多放大几倍：版图越大越能放大（单块角落版图本来就不大，基本不放大） */
export const maxZoom = (W: number) => Math.max(1, Math.min(2.8, W / 1300));

/** 视口宽高比为 A 时，放大倍数 1 对应的视口：整张版图刚好装下 */
export function camBase(W: number, H: number, A: number): [number, number] {
  return A > W / H ? [H * A, H] : [W, W / A];
}

/** 一个轴上的位置：视口比版图宽就居中，否则不让移出版图 */
const clampAxis = (c: number, size: number, total: number) => (size >= total ? (total - size) / 2 : Math.max(0, Math.min(total - size, c - size / 2)));

export function camFrom(W: number, H: number, z: number, cx: number, cy: number, A = W / H): Cam {
  const zz = Math.max(1, Math.min(maxZoom(W) * 1.5, z));
  const [w0, h0] = camBase(W, H, A);
  const w = w0 / zz, h = h0 / zz;
  return { x: clampAxis(cx, w, W), y: clampAxis(cy, h, H), w, h };
}

/** 跟随：把这些格子都框进来，留点边，最多放大到 maxZoom */
export function camFollow(W: number, H: number, rects: Rect[], A = W / H): Cam {
  if (!rects.length) return camFrom(W, H, 1, W / 2, H / 2, A);
  const x0 = Math.min(...rects.map((r) => r[0])), y0 = Math.min(...rects.map((r) => r[1]));
  const x1 = Math.max(...rects.map((r) => r[2])), y1 = Math.max(...rects.map((r) => r[3]));
  const pad = 1.35;
  const [w0, h0] = camBase(W, H, A);
  const z = Math.max(1, Math.min(maxZoom(W), w0 / ((x1 - x0) * pad), h0 / ((y1 - y0) * pad)));
  // 底部有操作轮盘挡着，焦点稍微往上放（视口中心往下挪）
  return camFrom(W, H, z, (x0 + x1) / 2, (y0 + y1) / 2 + (h0 / z) * 0.1, A);
}

/** 镜头平滑移动；instant 时直接跳过去（拖动、滚轮时） */
export function useAnimatedCam(target: Cam, instant: boolean): Cam {
  const [cam, setCam] = useState(target);
  const cur = useRef(target);
  const raf = useRef(0);
  useEffect(() => {
    cancelAnimationFrame(raf.current);
    const from = cur.current;
    const same = Math.abs(from.x - target.x) + Math.abs(from.y - target.y) + Math.abs(from.w - target.w) < 1;
    // 镜头移动也跟着倍速走；关动画时直接跳过去
    const k = prefs.value.speed;
    if (instant || same || !k) {
      cur.current = target;
      setCam(target);
      return;
    }
    const t0 = performance.now();
    const dur = 650 * k;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      const c = { x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e, w: from.w + (target.w - from.w) * e, h: from.h + (target.h - from.h) * e };
      cur.current = c;
      setCam(c);
      if (k < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [target.x, target.y, target.w, target.h]);
  return cam;
}
