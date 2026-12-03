// 落点风险预览、推荐选项、术语表：只用视图上的公开信息，结果合理
import { beforeAll, describe, expect, it } from 'vitest';
import { Game, ENGINE_VERSION } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision } from '../src/engine/types';
import { viewFor } from '../src/engine/view';
import { fightCreature } from '../src/engine/combat';
import { REG } from '../src/engine/registry';
import { CARD } from '../src/data';
import { TERM_BY_WORD, TERM_RE, TERMS } from '../src/client/terms';
import { MANUAL } from '../src/client/manual';

// store.ts 在模块顶层读 localStorage、location 并监听 hashchange：先装上最小的浏览器替身，再动态导入
const mem = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k) },
  location: { hash: '' },
  window: { addEventListener: () => {}, innerWidth: 1280, innerHeight: 720 },
});
let landingPreview: typeof import('../src/client/game/landing').landingPreview;
let recommend: typeof import('../src/client/game/recommend').recommend;
beforeAll(async () => {
  ({ landingPreview } = await import('../src/client/game/landing'));
  ({ recommend } = await import('../src/client/game/recommend'));
});

function newGame(): Game {
  const g = new Game({ seed: 5, options: { ...DEFAULT_OPTIONS }, seats: [{ name: '我', ai: false }, { name: 'AI', ai: true }], v: ENGINE_VERSION });
  for (let i = 0; i < 300 && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    g.submit(d.seat, aiChoose(g, d));
  }
  for (const p of g.s.players) Object.assign(p, { char: 'warrior', align: 'neutral', space: 'm7', str: 0, craft: 0, lives: 4, fate: 0, gold: 0, objects: [], followers: [], spells: [], trophies: [], toad: 0 });
  g.s.players[1].space = 'o12';
  return g;
}

describe('落点风险预览', () => {
  it('沙漠：只剩 1 条生命时危险，带着水壶就安全', () => {
    const g = newGame();
    g.s.players[0].lives = 1;
    const l = landingPreview(viewFor(g, 0), 0, 'm9')!;
    expect(l.risk).toBe('danger');
    expect(l.summary).toContain('沙漠');
    g.s.players[0].objects = [g.inst('water_bottle')];
    const l2 = landingPreview(viewFor(g, 0), 0, 'm9')!;
    expect(l2.risk).toBe('safe');
  });

  it('村庄安全；深渊有风险；格上的敌人给出胜率', () => {
    const g = newGame();
    expect(landingPreview(viewFor(g, 0), 0, 'o0')!.risk).toBe('safe');
    expect(landingPreview(viewFor(g, 0), 0, 'm6')!.risk).toBe('warn');
    g.s.spaces.o3.cards.push(g.inst('dragon'));
    const l = landingPreview(viewFor(g, 0), 0, 'o3')!;
    expect(l.risk).toBe('danger');
    expect(l.items.some((x) => x.text.includes('龙') && x.text.includes('胜'))).toBe(true);
  });

  it('不透露牌堆：冒险牌堆顶是龙，空的抽牌格只说“会再抽 1 张”', () => {
    const g = newGame();
    g.s.adventure.push('dragon');
    const l = landingPreview(viewFor(g, 0), 0, 'o1')!;
    expect(l.risk).toBe('safe');
    expect(JSON.stringify(l)).not.toContain('龙');
    expect(l.items.some((x) => x.text.includes('会再抽 1 张'))).toBe(true);
  });
});

describe('推荐选项', () => {
  it('精灵在树林遇到龙：推荐回避，理由带胜率', () => {
    const g = newGame();
    const p = g.s.players[0];
    Object.assign(p, { char: 'elf', space: 'o3' });
    const c = g.inst('dragon');
    const gen = fightCreature(g, p, { name: '龙', value: 7, psychic: false, cards: [c], dragon: true, rule: REG.enemy[c.id] }, {});
    const d = (gen.next(undefined as unknown as string[]).value as Decision[])[0];
    // 视图里的询问就是引擎挂好胜率的这一个
    const view = { ...viewFor(g, 0), decision: d };
    const r = recommend(view, d)!;
    expect(d.options[r.index].v).toBe('evade');
    expect(r.reason).toContain('%');
  });

  it('差距不明显时不推荐', () => {
    const g = newGame();
    const d: Decision = { seat: 0, tag: 'choice', prompt: '选一个', options: [{ v: 'a', label: 'A', rate: 0.2 }, { v: 'b', label: 'B', rate: 0.1 }] };
    expect(recommend({ ...viewFor(g, 0), decision: d }, d)).toBeNull();
  });
});

describe('术语表', () => {
  it('长的术语优先，【】里的卡名跳过；章节都存在', () => {
    const hits = [...'和幽灵灵能战斗，【力量药水】给力量'.matchAll(TERM_RE)].map((m) => m[0]);
    expect(hits).toEqual(['灵能战斗', '【力量药水】', '力量']);
    for (const t of TERMS) expect(MANUAL.some((m) => m.id === t.manual), t.term).toBe(true);
    for (const w of ['力量', '技巧', '生命', '命运', '光明命运', '黑暗命运', '金币', '战利品', '护符', '谕令王冠', '谕令术', '威能之门', '烈焰谷', '灵能战斗', '战斗', '回避', '遭遇', '遭遇编号', '外域', '中域', '内域', '随从', '物品', '魔法物品', '法术', '阵营', '蟾蜍', '阵亡', '出局', '重掷']) expect(TERM_BY_WORD.has(w), w).toBe(true);
    void CARD;
  });
});
