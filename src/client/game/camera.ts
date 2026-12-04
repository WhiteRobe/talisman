// 版图镜头：跟随模式聚焦正在操作的角色；锁定模式由玩家自己缩放、拖动，位置固定不变
import { useEffect, useRef, useState } from 'preact/hooks';
import { prefs } from '../store';
import { fxLevel } from '../fxlevel';
import { quietSeat } from './lux/core';

/** 视口（版图坐标）：宽高比永远和整张版图一致 */
export type Cam = { x: number; y: number; w: number; h: number };
/** 锁定时记下的镜头：放大倍数 + 中心点 */
export type CamLock = { z: number; cx: number; cy: number };
type Rect = [number, number, number, number];

/** 最多放大几倍：版图越大越能放大（单块角落版图本来就不大，基本不放大） */
export const maxZoom = (W: number) => Math.max(1, Math.min(2.8, W / 1300));
/** 玩家手动缩放（滚轮、捏合、按钮）能放大到的上限：比跟随时多一点。camFrom 和滚轮缩放共用，免得两边上限不一样时镜头在最大倍数处被推着走 */
export const userZoomMax = (W: number) => maxZoom(W) * 1.5;

/**
 * 视口宽高比为 A 时，放大倍数 1 对应的视口：整张版图刚好装下。
 * f：视口底部被行动托盘挡住的比例（0–0.5），版图要装进没被挡住的上面那部分；返回的是整个视口（含被挡住的部分）
 */
export function camBase(W: number, H: number, A: number, f = 0): [number, number] {
  const Av = A / (1 - f);
  const [w, hv] = Av > W / H ? [H * Av, H] : [W, W / Av];
  return [w, hv / (1 - f)];
}

/** 一个轴上的位置：视口比版图宽就居中，否则不让移出版图 */
const clampAxis = (c: number, size: number, total: number) => (size >= total ? (total - size) / 2 : Math.max(0, Math.min(total - size, c - size / 2)));

/** cx / cy 是整个视口的中心；纵向按没被托盘挡住的那部分来限位：放大后能把版图下沿拖到托盘上方 */
export function camFrom(W: number, H: number, z: number, cx: number, cy: number, A = W / H, f = 0): Cam {
  const zz = Math.max(1, Math.min(userZoomMax(W), z));
  const [w0, h0] = camBase(W, H, A, f);
  const w = w0 / zz, h = h0 / zz;
  const hv = h * (1 - f);
  return { x: clampAxis(cx, w, W), y: clampAxis(cy - h / 2 + hv / 2, hv, H), w, h };
}

/** 当前镜头对应的锁定参数（放大倍数以“整张版图刚好装进没被挡住的部分”为 1） */
export const camLockOf = (W: number, H: number, cam: Cam, f = 0): CamLock => ({ z: camBase(W, H, cam.w / cam.h, f)[0] / cam.w, cx: cam.x + cam.w / 2, cy: cam.y + cam.h / 2 });

/** 跟随：把这些格子都框进来，留点边，最多放大到 maxZoom */
export function camFollow(W: number, H: number, rects: Rect[], A = W / H, f = 0): Cam {
  if (!rects.length) return camFrom(W, H, 1, W / 2, H / 2, A, f);
  const x0 = Math.min(...rects.map((r) => r[0])), y0 = Math.min(...rects.map((r) => r[1]));
  const x1 = Math.max(...rects.map((r) => r[2])), y1 = Math.max(...rects.map((r) => r[3]));
  const pad = 1.35;
  const [w0, h0] = camBase(W, H, A, f);
  const z = Math.max(1, Math.min(maxZoom(W), w0 / ((x1 - x0) * pad), (h0 * (1 - f)) / ((y1 - y0) * pad)));
  // 焦点放在没被托盘挡住的那部分的中间（整个视口的中心往下挪被挡住的一半）
  return camFrom(W, H, z, (x0 + x1) / 2, (y0 + y1) / 2 + ((h0 / z) * f) / 2, A, f);
}

/** 把一块区域（全景里的一块扩展版图）完整放进没被托盘挡住的部分，居中、留一点边 */
export function camFit(W: number, H: number, r: Rect, A = W / H, f = 0, pad = 1.06): Cam {
  const [w0, h0] = camBase(W, H, A, f);
  const z = Math.max(1, Math.min(w0 / ((r[2] - r[0]) * pad), (h0 * (1 - f)) / ((r[3] - r[1]) * pad)));
  return camFrom(W, H, z, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2 + ((h0 / z) * f) / 2, A, f);
}

/** 镜头平滑移动；instant 时直接跳过去（拖动、滚轮时）。turn：回合标识，换人时这一段缓入缓出、中途轻轻拉远再推近（turn 强度） */
export function useAnimatedCam(target: Cam, instant: boolean, turn?: unknown): Cam {
  const [cam, setCam] = useState(target);
  const cur = useRef(target);
  const raf = useRef(0);
  const lastTurn = useRef(turn);
  // 玩家亲手拖动 / 缩放：这一次渲染就用新镜头，不等 effect 里 setCam 再渲染一遍。
  // 否则镜头总比输入晚一次渲染，期间到来的滚轮 / 捏合事件按旧镜头算缩放中心，画面就会来回跳
  const snap = instant ? target : null;
  if (snap) cur.current = snap;
  useEffect(() => {
    const turned = turn !== lastTurn.current;
    lastTurn.current = turn;
    cancelAnimationFrame(raf.current);
    const from = cur.current;
    const same = Math.abs(from.x - target.x) + Math.abs(from.y - target.y) + Math.abs(from.w - target.w) < 1;
    // 镜头移动也跟着倍速走；关动画时直接跳过去
    const k = prefs.value.speed;
    // 超级快进：长距离（移出半个视口、或缩放变化很大）直接跳过去
    const far = !!prefs.value.turbo && (Math.abs(from.x + from.w / 2 - target.x - target.w / 2) > from.w / 2 || Math.abs(from.y + from.h / 2 - target.y - target.h / 2) > from.h / 2 || Math.abs(Math.log(from.w / target.w)) > 0.3);
    if (instant || same || !k || far) {
      cur.current = target;
      setCam((c) => (c.x === target.x && c.y === target.y && c.w === target.w && c.h === target.h ? c : target));
      return;
    }
    const t0 = performance.now();
    // 换人：缓入缓出，时长略长；推拉幅度按 turn 强度（中途视口放大一点再收回，像镜头往后退半步）
    const push = turned && !quietSeat() ? fxLevel('turn') : 0;
    const dur = (push ? 650 + 350 * push : 650) * k;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / dur);
      const e = push ? (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2) : 1 - Math.pow(1 - k, 3);
      const c = { x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e, w: from.w + (target.w - from.w) * e, h: from.h + (target.h - from.h) * e };
      if (push) {
        // 以当前中心为轴拉远：最多放大 7% 的视口
        const z = 1 + 0.07 * push * Math.sin(Math.PI * k);
        c.x -= (c.w * (z - 1)) / 2;
        c.y -= (c.h * (z - 1)) / 2;
        c.w *= z;
        c.h *= z;
      }
      cur.current = c;
      setCam(c);
      if (k < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [target.x, target.y, target.w, target.h]);
  return snap ?? cam;
}
