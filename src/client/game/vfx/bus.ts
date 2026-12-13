// 版图特效的事件总线：Board 把新日志交给 pushVfx，这里翻成“法术光效 / 护符光柱 / 王冠光环 / 谕令闪电 / 结局边光”，
// 版图上的 VfxLayer 每帧取出来画。跟 Board 的动画队列互不阻塞：这些特效只是叠在版图上，不占用 AI 的等待时间。
import { CARD } from '../../../data';
import type { LogEntry } from '../../../engine/types';
import { kindOf } from '../../../engine/stats';
import { prefs } from '../../store';
import { attackStyle, spellFxOf, type AttackStyle, type SpellFxKind } from './spell-types';
import { fxOn, type VfxKey } from '../../fxlevel';
import { pushWorld } from './WorldFx';

/** 特效指向：某名角色（跟着棋子），或某个格子（badge：格上的牌 / 敌人那一角） */
export type VfxTarget = { seat: number } | { space: string; badge?: boolean };

export type VfxEvent =
  | { k: 'spell'; kind: SpellFxKind; style: AttackStyle; card?: string; from: number; to: VfxTarget | null }
  | { k: 'pillar'; seat: number }
  | { k: 'crown'; seat?: number }
  | { k: 'charge' }
  | { k: 'smite'; seat: number }
  | { k: 'reveal' };

export type LiveVfx = VfxEvent & { id: number; t0: number; dur: number };

/** 各类特效在倍速 ×1 下的时长（毫秒） */
const DUR: Record<string, number> = { attack: 1300, shield: 1500, heal: 1600, teleport: 1600, curse: 1700, arcane: 1300, pillar: 2600, crown: 2200, charge: 1100, smite: 900, reveal: 2800 };
/** 同时在场的特效上限（AI 快速对局时旧的直接丢掉） */
const MAX_LIVE = 10;

let seq = 0;
export const live: LiveVfx[] = [];
/** 有新特效时叫醒画布的循环 */
const wakers = new Set<() => void>();
export function onVfx(f: () => void): () => void {
  wakers.add(f);
  return () => void wakers.delete(f);
}

/** 特效属于设置里的哪一项：法术光效，其余（护符光柱、王冠、谕令、结局揭晓）是稀有时刻 */
export const vfxKeyOf = (e: VfxEvent): VfxKey => (e.k === 'spell' ? 'spells' : 'rare');

function add(e: VfxEvent, delay = 0) {
  if (!fxOn(vfxKeyOf(e))) return;
  const k = prefs.value.speed;
  const base = e.k === 'spell' ? DUR[e.kind] : DUR[e.k];
  live.push({ ...e, id: ++seq, t0: performance.now() + delay * k, dur: base * k } as LiveVfx);
  if (live.length > MAX_LIVE) live.splice(0, live.length - MAX_LIVE);
}

/** 法术施放后，从接下来几条日志里猜目标：先找别的角色，再找格子；找不到就当是打向同格的敌人 / 对自己 */
function targetOf(fresh: LogEntry[], i: number, caster: number, kind: SpellFxKind): VfxTarget | null {
  for (let j = i + 1; j < Math.min(fresh.length, i + 9); j++) {
    const e = fresh[j];
    if (e.kind === 'turn' || (e.kind === 'card' && e.t.includes('施放'))) break;
    if (e.seat !== undefined && e.seat !== caster) return { seat: e.seat };
    if (e.space && e.kind !== 'move') return { space: e.space };
    if (e.fight) return null;
  }
  return kind === 'attack' ? null : { seat: caster };
}

/** 把一批新日志翻成特效（动画关闭时什么也不做） */
export function pushVfx(fresh: LogEntry[]) {
  if (!prefs.value.speed || !fresh.length) return;
  pushWorld(fresh);
  // 一批太多（快进、AI 连续行动）：只看最后一段，免得叠成一团
  const list = fresh.length > 40 ? fresh.slice(-40) : fresh;
  let n = 0;
  list.forEach((e, i) => {
    if (n >= 6) return;
    const t = e.t;
    if (e.kind === 'card' && t.includes('施放谕令术')) {
      add({ k: 'charge' });
      n++;
    } else if (e.kind === 'card' && e.seat !== undefined && e.card && CARD[e.card] && t.includes('施放')) {
      const kind = spellFxOf(e.card);
      add({ k: 'spell', kind, style: attackStyle(e.card), card: e.card, from: e.seat, to: targetOf(list, i, e.seat, kind) });
      n++;
    } else if (e.kind === 'loss' && e.seat !== undefined && t.includes('谕令术')) {
      // 谕令术：每个失去生命的目标一道闪电，一道接一道
      add({ k: 'smite', seat: e.seat }, 380 + (n % 6) * 140);
      n++;
    } else if (e.kind === 'gain' && e.seat !== undefined && e.card && (kindOf(e.card) === 'talisman' || CARD[e.card]?.deck === 'talisman') && e.card !== 'false_talisman') {
      add({ k: 'pillar', seat: e.seat });
      n++;
    } else if (e.kind === 'move' && e.space === 'crown') {
      add({ k: 'crown', seat: e.seat }, 500);
      n++;
    } else if (e.kind === 'warn' && t.startsWith('结局揭晓')) {
      add({ k: 'reveal' });
      n++;
    }
  });
  if (n) for (const f of wakers) f();
}
