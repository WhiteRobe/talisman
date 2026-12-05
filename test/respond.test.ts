import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Game, ENGINE_VERSION, lifeStakes, rerollStakes } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision, type Player } from '../src/engine/types';
import { viewFor } from '../src/engine/view';
import { DEFAULT_ASK, autoAnswer, autoSingle, burstSkippable, respEffect, respName, type AskPrefs } from '../src/client/game/autoskip';

const ALL = ['base', 'reaper', 'dungeon', 'frostmarch', 'highland', 'woodland', 'sacred_pool', 'blood_moon', 'firelands', 'harbinger', 'dragon', 'nether_realm', 'deep_realms', 'promo', 'city'];

/** 座位 0 当作真人：prefs 为 null 时每个询问都由 AI 回答，否则先走自动跳过 */
function play(seed: number, packs: string[], prefs: AskPrefs | null, onDecision?: (d: Decision, g: Game) => void, maxSteps = 4000) {
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs, variants: packs.includes('sacred_pool') ? ['rewards'] : [] }, seats: [0, 1, 2, 3].map((i) => ({ name: `P${i}`, ai: i > 0 })), v: ENGINE_VERSION });
  let r = seed >>> 0 || 1;
  g.aiRandom = () => ((r = (r * 1103515245 + 12345) >>> 0) / 4294967296);
  let shown = 0;
  let auto = 0;
  /** 同一条对局走向上，默认档位会替真人自动应答的询问数（prefs 为 null 时也照样统计） */
  let skippable = 0;
  for (let steps = 0; !g.over && steps < maxSteps; steps++) {
    const i = g.waiting.findIndex((_, j) => g.answers[j] === undefined);
    // askAll 同时问的几名玩家也要检查标记
    for (const x of g.waiting) if (x.resp) expect(x.options.some((o) => o.v === x.resp!.def), x.prompt).toBe(true);
    const d = g.waiting[i];
    onDecision?.(d, g);
    const a = prefs && d.seat === 0 ? autoAnswer(d, prefs) ?? autoSingle(d, prefs) : null;
    if (d.seat === 0 && (autoAnswer(d, smart) ?? autoSingle(d, smart))) skippable++;
    if (a) auto++;
    else if (d.seat === 0) shown++;
    expect(g.submit(d.seat, a ? a.v : aiChoose(g, d))).toBeNull();
  }
  return { g, shown, auto, skippable };
}

const dec = (resp: Decision['resp'], rates: [number | undefined, number | undefined], tag: Decision['tag'] = 'yesno'): Decision => ({
  seat: 0, tag, prompt: '测试', options: [{ v: 'yes', label: '发动', rate: rates[0] }, { v: 'no', label: '不用', rate: rates[1] }], resp,
});
const smart = DEFAULT_ASK;
const always: AskPrefs = { level: 'always', src: {} };
const min: AskPrefs = { level: 'min', src: {} };

describe('自动跳过的判断', () => {
  it('主决策不跳过', () => {
    expect(autoAnswer(dec(undefined, [-1, 0]), smart)).toBeNull();
  });
  it('有意义时询问：发动明显不划算才跳过', () => {
    const r = { def: 'no', src: 'qr_moon_charm' };
    expect(autoAnswer(dec(r, [-0.2, 0]), smart)?.v).toBe('no');
    expect(autoAnswer(dec(r, [-0.2, 0]), smart)?.why).toBe('worse');
    expect(autoAnswer(dec(r, [-0.05, 0]), smart)).toBeNull();
    expect(autoAnswer(dec(r, [0.4, 0]), smart)).toBeNull();
    // 没有估值：照常问
    expect(autoAnswer(dec(r, [undefined, undefined]), smart)).toBeNull();
  });
  it('总是询问：除了“不再问”的来源都问', () => {
    const r = { def: 'no', src: 'qr_moon_charm' };
    expect(autoAnswer(dec(r, [-1, 0]), always)).toBeNull();
    expect(autoAnswer(dec({ ...r, stakes: 'none' }, [1, 0]), always)).toBeNull();
    expect(autoAnswer(dec(r, [1, 0]), { level: 'always', src: { qr_moon_charm: 'skip' } })?.why).toBe('src');
  });
  it('尽量少问：只问明显有利的', () => {
    const r = { def: 'no', src: 'x' };
    expect(autoAnswer(dec(r, [0.2, 0]), min)?.why).toBe('min');
    expect(autoAnswer(dec(r, [0.5, 0]), min)).toBeNull();
    expect(autoAnswer(dec(r, [undefined, undefined]), min)?.why).toBe('min');
  });
  it('引擎判断：none 跳过，blind 不按 rate 跳，key 在默认档必问', () => {
    expect(autoAnswer(dec({ def: 'no', src: 'x', stakes: 'none' }, [1, 0]), smart)?.why).toBe('none');
    expect(autoAnswer(dec({ def: 'no', src: 'x', stakes: 'blind' }, [-0.4, 0]), smart)).toBeNull();
    expect(autoAnswer(dec({ def: 'no', src: 'x', stakes: 'blind' }, [-0.4, 0]), min)?.why).toBe('min');
    expect(autoAnswer(dec({ def: 'no', src: 'x', stakes: 'key' }, [-0.5, 0]), smart)).toBeNull();
    expect(autoAnswer(dec({ def: 'no', src: 'x', stakes: 'key' }, [-0.5, 0]), min)?.why).toBe('worse');
  });
  it('生死关头：任何档位、任何来源设置都问；全部跳过也停下', () => {
    const d = dec({ def: 'no', src: 'ring_of_protection', stakes: 'high' }, [-1, 0]);
    expect(autoAnswer(d, min)).toBeNull();
    expect(autoAnswer(d, { level: 'min', src: { ring_of_protection: 'skip' } })).toBeNull();
    expect(burstSkippable(d)).toBe(false);
  });
  it('来源设置“总是问”压过档位', () => {
    expect(autoAnswer(dec({ def: 'no', src: 'x' }, [-1, 0]), { level: 'min', src: { x: 'ask' } })).toBeNull();
  });
  it('默认项不在选项里：不跳过', () => {
    expect(autoAnswer(dec({ def: 'keep', src: 'x' }, [-1, 0]), min)).toBeNull();
  });
  it('唯一选项：战斗确认代选，回合菜单 / 移动 / 选角色不代选', () => {
    const one = (tag: Decision['tag']): Decision => ({ seat: 0, tag, prompt: 'x', options: [{ v: 'go', label: '开打' }] });
    expect(autoSingle(one('fight'), smart)?.v).toBe('go');
    expect(autoSingle(one('turnMenu'), smart)).toBeNull();
    expect(autoSingle(one('move'), smart)).toBeNull();
    expect(autoSingle(one('pickChar'), smart)).toBeNull();
    expect(autoSingle(one('fight'), always)).toBeNull();
  });
  it('来源显示名和效果文字', () => {
    expect(respName({ src: 'qr_moon_charm' })).toBe('月之咒');
    expect(respName({ src: 'char:valkyrie' })).toBe('女武神');
    expect(respName({ src: 'rule:fate', name: '命运重掷' })).toBe('命运重掷');
    expect(respEffect({ src: 'qr_moon_charm' })).toContain('6');
    expect(respEffect({ src: 'char:valkyrie' })).toBeTruthy();
  });
});

describe('响应标记的关键程度', () => {
  const p = (lives: number) => ({ lives } as Player);
  it('防止失去生命：最后一条命为 high，否则 key', () => {
    expect(lifeStakes(p(1))).toBe('high');
    expect(lifeStakes(p(2))).toBe('key');
    expect(lifeStakes(p(2), 2)).toBe('high');
  });
  it('战斗重掷：怎么都追不上为 none', () => {
    // 基础 3，对方 12：骰子最多 8，也只有 11
    expect(rerollStakes(p(3), 5, 12, 3)).toBe('none');
    expect(rerollStakes(p(3), 5, 9, 3)).toBe('key');
    expect(rerollStakes(p(1), 5, 9, 3)).toBe('high');
    // 平手时要能超过才有意义
    expect(rerollStakes(p(1), 11, 11, 4)).toBe('key');
    expect(rerollStakes(p(1), 11, 11, 3)).toBe('none');
  });
});

describe('引擎里的响应标记', () => {
  beforeAll(() => { Game.strictResp = true; });
  afterAll(() => { Game.strictResp = false; });

  it('全扩展对局：标记的默认项都在选项里、能序列化、视图里带着', () => {
    let resp = 0;
    const srcs = new Set<string>();
    for (const seed of [3, 11, 29]) {
      play(seed, ALL, null, (d, g) => {
        if (!d.resp) return;
        resp++;
        srcs.add(d.resp.src);
        expect(JSON.parse(JSON.stringify(d))).toEqual(d);
        expect(viewFor(g, d.seat).decision?.resp).toEqual(d.resp);
      });
    }
    for (const seed of [5, 17]) play(seed, ['base', 'cataclysm', 'blood_moon', 'sacred_pool', 'woodland'], null, (d) => { if (d.resp) { resp++; srcs.add(d.resp.src); } });
    expect(resp).toBeGreaterThan(20);
    expect(srcs.size).toBeGreaterThan(8);
  }, 60_000);

  it('标记不改变决策序列：同一份选择历史照常回放', () => {
    const { g } = play(7, ['base', 'cataclysm', 'blood_moon', 'sacred_pool', 'woodland'], smart, undefined, 3000);
    const r = Game.replay(g.setup, g.history);
    expect(r.s.log.length).toBe(g.s.log.length);
    expect(JSON.stringify(r.waiting)).toBe(JSON.stringify(g.waiting));
  }, 30_000);

  it('默认档位明显减少真人被问的次数', () => {
    // 在同一条对局走向上比：自动应答会改变对局走向，两次对局的长短不同，直接比两局的总询问数没有意义
    let shown = 0;
    let skippable = 0;
    let auto = 0;
    for (const seed of [2, 13, 31, 47]) {
      const b = play(seed, ['base', 'cataclysm', 'blood_moon', 'sacred_pool', 'woodland', 'firelands'], null, undefined, 2500);
      shown += b.shown;
      skippable += b.skippable;
      auto += play(seed, ['base', 'cataclysm', 'blood_moon', 'sacred_pool', 'woodland', 'firelands'], smart, undefined, 1500).auto;
    }
    expect(auto).toBeGreaterThan(0);
    // 至少有一成的询问可以替真人省掉
    expect(skippable).toBeGreaterThan(shown * 0.1);
  }, 60_000);
});
