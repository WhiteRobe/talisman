// 棋子（token）：BoardMap 的 Token 每次逐格移动时调用这里。
// 光尘拖尾、落格扬尘由版图上的 LuxBoard 画（事件总线），立牌落地的弹性压缩在这里直接用 WAAPI 做（只动立牌内层的 transform）。
import { prefs } from '../../store';
import { emitLux, lv, quietSeat } from './core';

/**
 * el：Token 外层（负责平移的 g）；pts：途经点（版图坐标，含起点和终点）；dur：这次移动的时长（毫秒，已乘倍速）
 */
export function luxTokenMove(el: SVGGElement, pts: [number, number][], sc: number, dur: number, cls: string) {
  const k = lv('token');
  const m = /tok-s(\d+)/.exec(cls);
  if (!k || pts.length < 2 || document.hidden) return;
  // 角色棋子：光尘拖尾、落格扬尘；人偶（死神、狼人、先驱者）没有座位，只做落地的弹性压缩
  if (m) {
    const seat = Number(m[1]);
    if (quietSeat(seat)) return;
    emitLux({ k: 'move', seat, pts, dur, sc, t0: performance.now() });
  } else if (quietSeat()) return;
  // 落地：立牌被压扁一点再弹回（以底座为轴）
  const std = el.querySelector<SVGGElement>(':scope > .standee');
  if (!std) return;
  const a = 0.14 * k;
  std.animate([
    { transform: 'scale(1, 1)' },
    { transform: `scale(${1 + a * 0.8}, ${1 - a})`, offset: 0.28 },
    { transform: `scale(${1 - a * 0.35}, ${1 + a * 0.45})`, offset: 0.6 },
    { transform: 'scale(1, 1)' },
  ], { duration: 420 * (prefs.value.speed || 1), delay: dur * 0.94, easing: 'ease-out' });
}
