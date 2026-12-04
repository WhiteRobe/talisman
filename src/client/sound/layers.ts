// 动态音乐的分层状态机（纯函数）：平时 / 战斗中 / 紧张（有人登上王冠、末日临近）/ 濒死（自己只剩 1 条生命）。
// 对局只管报告“发生了什么”，这里算出每一层该多响；引擎每个节拍读一次，按小节平滑过渡。

/** 战斗动画放完后战斗层再撑多久（秒），然后用 COMBAT_FADE 秒淡出 */
export const COMBAT_HOLD = 3.5;
export const COMBAT_FADE = 4;
/** 一次战斗最少算多长（动画关掉时只有一条日志，没有时长） */
export const COMBAT_MIN = 2.5;

export interface LayerState {
  /** 战斗层持续到这个时间（AudioContext 时钟，秒），之后淡出 */
  combatUntil: number;
  /** 紧张层：有人在王冠上、末日倒计时快到了…… */
  tension: boolean;
  /** 心跳层：自己只剩 1 条生命 */
  low: boolean;
  /** 设置 → 声音 → 动态音乐 */
  enabled: boolean;
}

export interface LayerMix {
  /** 主旋律与伴奏（战斗时稍微让一点位置） */
  base: number;
  combat: number;
  tension: number;
  heart: number;
}

export const idleLayers = (enabled = true): LayerState => ({ combatUntil: -Infinity, tension: false, low: false, enabled });

/** 战斗开始：dur 是战斗动画还要放多久（秒）；连着打几场就一直续上 */
export function engageCombat(s: LayerState, now: number, dur: number): LayerState {
  const until = now + Math.max(COMBAT_MIN, dur) + COMBAT_HOLD;
  return { ...s, combatUntil: Math.max(s.combatUntil, until) };
}

export function setMood(s: LayerState, mood: { tension?: boolean; low?: boolean; enabled?: boolean }): LayerState {
  return { ...s, ...Object.fromEntries(Object.entries(mood).filter(([, v]) => v !== undefined)) };
}

/** 此刻各层的目标音量（0–1） */
export function layerMix(s: LayerState, now: number): LayerMix {
  if (!s.enabled) return { base: 1, combat: 0, tension: 0, heart: 0 };
  let combat = 0;
  if (now < s.combatUntil) combat = Math.min(1, (s.combatUntil - now) / COMBAT_FADE);
  const tension = s.tension ? 1 : 0;
  const heart = s.low ? 1 : 0;
  // 战斗、紧张时主旋律让出一点空间；濒死时整体再暗一点，心跳更清楚
  const base = Math.max(0.6, 1 - 0.15 * combat - 0.1 * tension - 0.15 * heart);
  return { base, combat, tension, heart };
}

/** 局势强度（试听台显示、测试用）：0 平静 1 紧张 2 战斗 3 战斗且紧张 */
export function intensity(m: LayerMix): number {
  return (m.combat > 0.05 ? 2 : 0) + (m.tension > 0.05 ? 1 : 0);
}
