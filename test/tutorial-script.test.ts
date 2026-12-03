import { describe, expect, it } from 'vitest';
import { Game, ENGINE_VERSION } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type GameSetup } from '../src/engine/types';
import { viewFor } from '../src/engine/view';
import { ME, STEPS, TUTORIAL_SETUP, settle } from '../src/client/tutorial-script/script';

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

describe('教学关流程', () => {
  it('步骤数在 10–15 之间，最后一步是完成', () => {
    expect(STEPS.length).toBeGreaterThanOrEqual(10);
    expect(STEPS.length).toBeLessThanOrEqual(15);
    expect(STEPS[STEPS.length - 1].last).toBe(true);
    for (const s of STEPS) if (s.want) expect(s.done, s.id).toBeTruthy();
  });

  it('按引导一步步点，能走到教学完成，中间不卡住', () => {
    const g = new Game(structuredClone(TUTORIAL_SETUP));
    let i = settle(0, viewFor(g, ME));
    const visited: string[] = [];
    let clicks = 0;
    for (let guard = 0; guard < 100 && !STEPS[i].last; guard++) {
      const v = viewFor(g, ME);
      const s = STEPS[i];
      visited.push(s.id);
      if (!s.want) {
        // “下一步”
        i = settle(i + 1, v);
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
      i = settle(i, viewFor(g, ME));
    }
    expect(STEPS[i].last).toBe(true);
    expect(g.over).toBe(true);
    expect(g.s.winner).toBe(ME);
    // 每一步都走到了（不会因为局面跑偏被跳过）
    expect(new Set(visited)).toEqual(new Set(STEPS.filter((s) => !s.last).map((s) => s.id)));
    // 剧本兑现：拿到剑、换了 1 点力量、花了 1 点命运
    const p = g.s.players[ME];
    expect(p.objects.map((o) => o.id)).toContain('sword');
    expect(p.str).toBe(1);
    expect(p.fate).toBe(0);
    expect(g.s.log.some((e) => e.t.includes('原地休息'))).toBe(true);
    expect(clicks).toBeLessThanOrEqual(20);
  });
});
