import { describe, expect, it } from 'vitest';
import { Game, ENGINE_VERSION } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type GameSetup } from '../src/engine/types';
import { viewFor } from '../src/engine/view';
import { AI, CHAPTERS, CROWN_SETUP, ME, MIDDLE_SETUP, TUTORIAL_SETUP, settle, type Chapter } from '../src/client/tutorial-script/script';
import { CARD } from '../src/data';
import { strength, craft } from '../src/engine/stats';

const seats = [{ name: 'A', ai: true }, { name: 'B', ai: true }];

/** AI 自己下到结束（或步数上限），返回局面 */
function selfPlay(setup: GameSetup, max = 400) {
  const g = new Game(structuredClone(setup));
  let r = 7;
  g.aiRandom = () => ((r = (r * 1103515245 + 12345) >>> 0) / 4294967296);
  for (let k = 0; k < max && !g.over; k++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    expect(g.submit(d.seat, aiChoose(g, d))).toBeNull();
  }
  return g;
}

describe('剧本通道', () => {
  it('不传剧本：随机数消耗和日志与原来完全一样', () => {
    const base: GameSetup = { seed: 99, options: { ...DEFAULT_OPTIONS }, seats, v: ENGINE_VERSION };
    const a = selfPlay(base);
    // 显式传 undefined 也不变
    const b = selfPlay({ ...base, script: undefined });
    expect(b.s.rngCount).toBe(a.s.rngCount);
    expect(b.s.log.map((e) => e.t)).toEqual(a.s.log.map((e) => e.t));
    expect(a.s.scriptDie).toBeUndefined();
  });

  it('骰子按剧本出，用完后照常随机；牌堆顶按剧本抽；角色定死', () => {
    const g = new Game({ seed: 1, options: { ...DEFAULT_OPTIONS, packs: ['base'] }, seats, v: ENGINE_VERSION, script: { chars: ['troll', 'monk'], dice: [3, 4], adventure: ['bear', 'ring'] } });
    expect(g.s.players.map((p) => p.char)).toEqual(['troll', 'monk']);
    // 没有选角色这一步，直接进回合
    expect(g.waiting[0].tag).toBe('turnMenu');
    const top = g.s.adventure.slice(-2);
    expect(top).toEqual(['ring', 'bear']);
    expect(g.d6()).toBe(3);
    expect(g.d6()).toBe(4);
    const before = g.s.rngCount;
    const d = g.d6();
    expect(d).toBeGreaterThanOrEqual(1);
    expect(d).toBeLessThanOrEqual(6);
    expect(g.s.rngCount).toBe(before + 1);
    expect(g.s.scriptDie).toBe(2);
  });

  it('跳过的座位原地休息；到里程碑结束', () => {
    const g = new Game({ seed: 2, options: { ...DEFAULT_OPTIONS }, seats, v: ENGINE_VERSION, script: { chars: ['warrior', 'dwarf'], idle: [1], end: { seat: 0, turns: 2, reason: '到点了' } } });
    let n = 0;
    while (!g.over && n++ < 200) {
      const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
      expect(d.seat).toBe(0);
      g.submit(d.seat, aiChoose(g, d));
    }
    expect(g.over).toBe(true);
    expect(g.s.winner).toBe(0);
    expect(g.s.winReason).toBe('到点了');
    expect(g.s.log.filter((e) => e.t.includes('原地休息')).length).toBe(1);
  });

  it('剧本是 setup 的一部分：回放一致', () => {
    const g = selfPlay(TUTORIAL_SETUP, 60);
    const r = Game.replay(structuredClone(TUTORIAL_SETUP), g.history);
    expect(r.s.log.map((e) => e.t)).toEqual(g.s.log.map((e) => e.t));
    expect(r.s.rngCount).toBe(g.s.rngCount);
  });
});

describe('剧本开局状态覆盖', () => {
  it('按座位改格子、属性、生命、命运、金币、物品、护符、战利品，不消耗随机数', () => {
    const script = { chars: ['warrior', 'dwarf'], idle: [1] };
    const plain = new Game({ seed: 5, options: { ...DEFAULT_OPTIONS, packs: ['base'] }, seats, v: ENGINE_VERSION, script });
    const g = new Game({
      seed: 5, options: { ...DEFAULT_OPTIONS, packs: ['base'] }, seats, v: ENGINE_VERSION,
      script: { ...script, start: [{ space: 'i0', str: 7, craft: 5, lives: 3, fate: 0, gold: 4, align: 'good', objects: ['sword', 'p_armour'], talismans: 1, trophies: ['goblin'] }, null] },
    });
    expect(g.s.rngCount).toBe(plain.s.rngCount);
    const p = g.s.players[0];
    expect(p.space).toBe('i0');
    expect(p.inner).toEqual({ done: true });
    expect(strength(g.s, p)).toBe(7);
    expect(craft(g.s, p)).toBe(5);
    expect([p.lives, p.fate, p.gold, p.align]).toEqual([3, 0, 4, 'good']);
    expect(p.objects.map((o) => o.id)).toEqual(['sword', 'p_armour', 'talisman_card']);
    expect(p.trophies.map((o) => o.id)).toEqual(['goblin']);
    // 物品是从牌堆里挪出来的，总数不变
    const count = (id: string) => g.s.adventure.filter((x) => x === id).length;
    expect(count('sword')).toBe(plain.s.adventure.filter((x) => x === 'sword').length - 1);
    expect(g.s.purchase.p_armour).toBe(plain.s.purchase.p_armour - 1);
    expect(g.s.talismans).toBe(plain.s.talismans - 1);
    expect(new Set(p.objects.map((o) => o.uid)).size).toBe(3);
    // 没写的座位保持角色默认
    expect(g.s.players[1]).toEqual(plain.s.players[1]);
    // 内域开局：回合菜单是“移动”（每回合 1 格）
    expect(g.waiting[0].options.map((o) => o.v)).toContain('inner');
  });

  it('回放一致', () => {
    for (const setup of [MIDDLE_SETUP, CROWN_SETUP]) {
      const g = selfPlay(setup, 80);
      const r = Game.replay(structuredClone(setup), g.history);
      expect(r.s.log.map((e) => e.t)).toEqual(g.s.log.map((e) => e.t));
    }
  });
});

/** 按引导一步步点到这一章结束，返回对局和点击次数 */
function walk(ch: Chapter) {
  const steps = ch.steps;
  const g = new Game(structuredClone(ch.setup));
  let i = settle(0, viewFor(g, ME), steps);
  const visited: string[] = [];
  let clicks = 0;
  for (let guard = 0; guard < 100 && !steps[i].last; guard++) {
    const v = viewFor(g, ME);
    const s = steps[i];
    visited.push(s.id);
    if (!s.want) {
      // “下一步”
      i = settle(i + 1, v, steps);
      clicks++;
      continue;
    }
    // 要操作的步骤：引导指的选项必须真的在托盘上，而且只有真人在等
    expect(g.waiting.every((d) => d.seat === ME), s.id).toBe(true);
    const want = s.want(v);
    expect(want, `${s.id}：${v.decision?.prompt}`).not.toBeNull();
    expect(v.decision!.options.some((o) => o.v === want), s.id).toBe(true);
    expect(g.submit(ME, want!)).toBeNull();
    clicks++;
    i = settle(i, viewFor(g, ME), steps);
  }
  expect(steps[i].last).toBe(true);
  expect(g.over).toBe(true);
  expect(g.s.winner).toBe(ME);
  // 每一步都走到了（不会因为局面跑偏被跳过）
  expect(new Set(visited)).toEqual(new Set(steps.filter((s) => !s.last).map((s) => s.id)));
  // 剧本里的 AI 从头到尾都在休息
  expect(g.history.every((h) => h.seat === ME)).toBe(true);
  return { g, clicks };
}

describe('教学关流程', () => {
  it('三章，每章 8–15 步，最后一步是完成；开场白放正中', () => {
    expect(CHAPTERS.map((c) => c.id)).toEqual(['journey', 'middle', 'crown']);
    for (const c of CHAPTERS) {
      expect(c.steps.length, c.id).toBeGreaterThanOrEqual(8);
      expect(c.steps.length, c.id).toBeLessThanOrEqual(15);
      expect(c.steps[c.steps.length - 1].last).toBe(true);
      expect(c.steps[0].center).toBe(true);
      expect(c.learn.length).toBeGreaterThan(0);
      for (const s of c.steps) if (s.want) expect(s.done, s.id).toBeTruthy();
      expect(new Set(c.steps.map((s) => s.id)).size).toBe(c.steps.length);
    }
  });

  it('第一章“踏上旅途”：按引导一步步点到完成', () => {
    const { g, clicks } = walk(CHAPTERS[0]);
    // 剧本兑现：拿到剑、换了 1 点力量、花了 1 点命运
    const p = g.s.players[ME];
    expect(p.objects.map((o) => o.id)).toContain('sword');
    expect(p.str).toBe(1);
    expect(p.fate).toBe(0);
    expect(g.s.log.some((e) => e.t.includes('原地休息'))).toBe(true);
    expect(clicks).toBeLessThanOrEqual(20);
  });

  it('第二章“进入中域”：开局状态生效，过桥打哨兵、神殿拿护符、打开威能之门', () => {
    const start = new Game(structuredClone(MIDDLE_SETUP)).s.players[ME];
    expect(start.space).toBe('o3');
    expect([start.str + 4, start.craft + 2, start.fate]).toEqual([6, 4, 0]);
    expect(start.objects.map((o) => o.id)).toEqual(['sword', 'armour']);
    const { g, clicks } = walk(CHAPTERS[1]);
    const p = g.s.players[ME];
    const logs = g.s.log.map((e) => e.t);
    expect(logs.some((t) => t.includes('击败了哨兵'))).toBe(true);
    expect(logs.some((t) => t.includes('掷骰（祈祷）：4、6'))).toBe(true);
    expect(logs.some((t) => t.includes('穿过威能之门'))).toBe(true);
    expect(p.objects.some((o) => CARD[o.id]?.deck === 'talisman')).toBe(true);
    expect(p.space).toBe('i0');
    expect(p.lives).toBe(5);
    expect(clicks).toBeLessThanOrEqual(20);
  });

  it('第三章“夺取王冠”：内域考验、烈焰谷、谕令术淘汰 AI 获胜', () => {
    const s0 = new Game(structuredClone(CROWN_SETUP)).s;
    expect(s0.players[ME].space).toBe('i0');
    expect(s0.players[ME].objects.map((o) => o.id)).toContain('talisman_card');
    expect(s0.players[AI].lives).toBe(1);
    expect(s0.players[AI].space).toBe('o12');
    const { g, clicks } = walk(CHAPTERS[2]);
    const logs = g.s.log.map((e) => e.t);
    for (const sp of ['地穴', '死神', '狼人巢穴', '烈焰谷', '谕令王冠']) expect(logs.some((t) => t.includes(`前进到了${sp}`)), sp).toBe(true);
    expect(logs.some((t) => t.includes('施放谕令术'))).toBe(true);
    expect(g.s.players[AI].out).toBe(true);
    expect(g.s.players[ME].space).toBe('crown');
    expect(g.s.winReason).toBe('其他角色全部出局');
    expect(clicks).toBeLessThanOrEqual(20);
  });
});
