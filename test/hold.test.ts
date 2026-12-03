import { beforeAll, describe, expect, it } from 'vitest';
import type { LogEntry } from '../src/engine/types';
import type { Fx } from '../src/client/game/fx/timing';
import type { Herald } from '../src/client/game/explain';

// fx/hold 引到 fx/timing → store.ts，后者在模块顶层读 localStorage、location：先装上最小的浏览器替身，再动态导入
const mem = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k) },
  location: { hash: '' },
  window: { addEventListener: () => {}, innerWidth: 1280, innerHeight: 720 },
});

let H: typeof import('../src/client/game/fx/hold');
let T: typeof import('../src/client/game/fx/timing');
beforeAll(async () => {
  H = await import('../src/client/game/fx/hold');
  T = await import('../src/client/game/fx/timing');
});

const names = ['阿明', 'AI·老张', '小红'];
// 单机热座：0、2 号是本机真人，1 号是 AI
const mine = (s: number) => s === 0 || s === 2;
const side = (name: string) => ({ name, base: 3, roll: [4], total: 7 });
const fight = (e: Partial<LogEntry>, a: string, b: string): Fx => ({ kind: 'fight', tier: 'cinema', ms: 4400, e: { t: '战斗', kind: 'fight', ...e, fight: { psychic: false, a: side(a), b: side(b), result: 'win' } } });
const card = (seat?: number, t = '抽到【狼】'): Fx => ({ kind: 'card', ms: 2800, e: { t, kind: 'card', card: 'wolf', seat } });
const dice = (seat: number | undefined, t: string): Fx => ({ kind: 'dice', ms: 1500, e: { t, kind: 'roll', dice: [3], seat } });

describe('与你有关的结算：哪一项要停住', () => {
  it('战斗：交战任一方是本机真人（热座的每个真人）', () => {
    expect(H.holdsFx(fight({ seat: 0 }, '阿明', '狼'), names, mine)).toBe(true);
    expect(H.holdsFx(fight({ seat: 2 }, '小红', '巨人'), names, mine)).toBe(true);
    // AI 打你：你是受击方
    expect(H.holdsFx(fight({ seat: 1 }, 'AI·老张', '阿明'), names, mine)).toBe(true);
    // AI 打生物、AI 打 AI：不停
    expect(H.holdsFx(fight({ seat: 1 }, 'AI·老张', '狼'), names, mine)).toBe(false);
    expect(H.holdsFx(fight({}, '狼', 'AI·老张'), names, mine)).toBe(false);
  });

  it('在线：只有自己的座位算', () => {
    const me1 = (s: number) => s === 1;
    expect(H.holdsFx(fight({ seat: 1 }, 'AI·老张', '狼'), names, me1)).toBe(true);
    expect(H.holdsFx(fight({ seat: 0 }, '阿明', '狼'), names, me1)).toBe(false);
  });

  it('抽牌 / 施法：抽牌者、施法者是你', () => {
    expect(H.holdsFx(card(0), names, mine)).toBe(true);
    expect(H.holdsFx(card(2, '小红 施放【传送术】'), names, mine)).toBe(true);
    expect(H.holdsFx(card(1), names, mine)).toBe(false);
    // 没有座位（效果把牌放到格子上）
    expect(H.holdsFx(card(undefined), names, mine)).toBe(false);
  });

  it('掷骰：只停你掷的、有后果的掷骰；移动骰不停', () => {
    expect(H.holdsFx(dice(0, '阿明 掷骰（祈祷）：3'), names, mine)).toBe(true);
    expect(H.holdsFx(dice(0, '阿明 掷骰（威能之门）：3、5'), names, mine)).toBe(true);
    expect(H.holdsFx(dice(0, '阿明 掷骰（峭壁）：2'), names, mine)).toBe(true);
    expect(H.holdsFx(dice(0, '阿明 花 1 点命运重掷：6'), names, mine)).toBe(true);
    expect(H.holdsFx(dice(0, '阿明 掷骰（移动）：4'), names, mine)).toBe(false);
    expect(H.holdsFx(dice(0, '阿明 花 1 点命运重掷移动骰：6'), names, mine)).toBe(false);
    expect(H.holdsFx(dice(0, '迅捷护符：重掷 5'), names, mine)).toBe(false);
    // 战斗里的加值骰（随后的战斗本身会停）、AI 的、没有座位的
    expect(H.holdsFx(dice(0, '弓箭：+3'), names, mine)).toBe(false);
    expect(H.holdsFx(dice(1, 'AI·老张 掷骰（祈祷）：3'), names, mine)).toBe(false);
    expect(H.holdsFx(dice(undefined, '死神掷出 3、4'), names, mine)).toBe(false);
  });

  it('关键事件缎带：是你的才停，结局揭晓没有座位不停', () => {
    const h = (seat?: number): Herald => ({ icon: '✦', title: 'x', tone: 'gold', seat });
    expect(H.holdsHerald(h(0), mine)).toBe(true);
    expect(H.holdsHerald(h(1), mine)).toBe(false);
    expect(H.holdsHerald(h(undefined), mine)).toBe(false);
  });
});

describe('与你有关的结算：设置与停住的帧', () => {
  it('偏好：缺省和不在档位里的值都是点击后才消失', () => {
    expect(H.holdMode(undefined)).toBe('click');
    expect(H.holdMode('click')).toBe('click');
    expect(H.holdMode(4)).toBe(4);
    expect(H.holdMode(3)).toBe('click');
    expect(H.holdMode('4')).toBe('click');
  });

  it('抽牌停在翻面完成之后、飞走之前；继续时跳到飞走', () => {
    const p = H.holdPoint(card(0));
    expect(p.at).toBeGreaterThan(T.CARD_MS * T.CARD_T.flipEnd);
    expect(p.at).toBeLessThan(T.CARD_MS * T.CARD_T.leave);
    expect(p.resume).toBe(T.CARD_MS * T.CARD_T.leave);
    expect(p.fade).toBe(false);
    expect(p.at + p.rest).toBeLessThan(T.CARD_MS);
  });

  it('战斗停在亮出胜负之后、结束之前（三档都是）', () => {
    for (const tier of ['cinema', 'standard', 'simple'] as const) {
      const f: Fx = { ...fight({ seat: 0 }, '阿明', '狼'), tier } as Fx;
      const t = T.fightTimes(false, tier);
      const p = H.holdPoint(f);
      expect(p.at).toBeGreaterThan(t.result);
      expect(p.at).toBeLessThan(t.end);
      expect(p.fade).toBe(true);
    }
  });

  it('掷骰停在骰子停稳之后', () => {
    const p = H.holdPoint(dice(0, '阿明 掷骰（祈祷）：3'));
    expect(p.at).toBeGreaterThan(1200);
    expect(p.at).toBeLessThan(1500);
  });
});
