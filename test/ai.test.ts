// AI 的关键决策：按胜率决定打不打、该不该花命运重掷、别送死、别在桥头 / 沙漠白白掉血；推荐选项和 AI 的选择一致
import { describe, expect, it } from 'vitest';
import { Game, ENGINE_VERSION } from '../src/engine/game';
import { aiChoose, aiScores, type AiLevel } from '../src/ai';
import { diceOdds, drawEV, lifeCost, deathCost } from '../src/ai/eval';
import { DEFAULT_OPTIONS, type Decision, type Option } from '../src/engine/types';

function newGame(packs: string[] = ['base']): Game {
  const g = new Game({ seed: 7, options: { ...DEFAULT_OPTIONS, packs }, seats: [{ name: 'A', ai: true }, { name: 'B', ai: true }], v: ENGINE_VERSION });
  for (let i = 0; i < 300 && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    g.submit(d.seat, aiChoose(g, d));
  }
  for (const p of g.s.players) Object.assign(p, { char: 'warrior', align: 'neutral', space: 'o1', str: 0, craft: 0, lives: 4, fate: 2, gold: 1, objects: [], followers: [], spells: [], trophies: [], toad: 0, miss: 0, quest: null, next: null });
  g.s.players[1].space = 'o13';
  for (const st of Object.values(g.s.spaces)) st.cards = [];
  return g;
}

/** 固定扰动为 0 的 AI 选择 */
function choose(g: Game, d: Decision, level: AiLevel = 'adventurer') {
  const r = g.aiRandom;
  g.aiRandom = () => 0;
  try {
    return aiChoose(g, d, level);
  } finally {
    g.aiRandom = r;
  }
}

const fightDecision = (win: number, lose: number, mine = 6, theirs = 6, extra: Option[] = []): Decision => ({
  seat: 0,
  tag: 'fight',
  prompt: '和龙战斗',
  options: [{ v: 'evade', label: '回避（精灵在树林中）', rate: 0.3 }, ...extra, { v: 'roll', label: '开打（掷攻击骰）', rate: 0.5 }],
  odds: { kind: 'fight', vs: '龙', psychic: false, win, tie: 1 - win - lose, lose, mine, theirs },
});

describe('估值工具', () => {
  it('简化胜率：点数差 0 时胜负对称；多一颗骰更好；对方不掷骰更好', () => {
    const o = diceOdds(0);
    expect(o.win).toBeCloseTo(o.lose, 6);
    expect(o.win + o.tie + o.lose).toBeCloseTo(1, 6);
    expect(diceOdds(0, 2).win).toBeGreaterThan(o.win);
    expect(diceOdds(0, 1, false).win).toBeGreaterThan(o.win);
  });

  it('生命越少，失去 1 条越贵；失去最后一条就是阵亡', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.lives = 5;
    const high = lifeCost(p);
    p.lives = 2;
    const low = lifeCost(p);
    p.lives = 1;
    expect(low).toBeGreaterThan(high);
    expect(lifeCost(p)).toBe(deathCost(p));
    expect(deathCost(p)).toBeGreaterThan(3);
  });

  it('抽牌的期望：强角色比弱角色高', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.str = 0;
    const weak = drawEV(g.s, p);
    p.str = 6;
    expect(drawEV(g.s, p)).toBeGreaterThan(weak);
  });
});

describe('战斗', () => {
  it('胜率很低时回避，胜率高时开打', () => {
    const g = newGame();
    expect(choose(g, fightDecision(0.1, 0.8, 3, 9))).toBe('evade');
    expect(choose(g, fightDecision(0.85, 0.08, 9, 3))).toBe('roll');
  });

  it('只剩 1 条生命：五五开也不打；新手档也不送死', () => {
    const g = newGame();
    g.s.players[0].lives = 1;
    expect(choose(g, fightDecision(0.45, 0.42))).toBe('evade');
    // 新手档扰动很大，但必死的仗一次都不该打
    for (let i = 0; i < 200; i++) expect(aiChoose(g, fightDecision(0.15, 0.75, 3, 9), 'novice')).toBe('evade');
  });

  it('没把握时先用加成（雇佣兵 +3），稳赢时不浪费', () => {
    const g = newGame();
    const merc: Option = { v: 'merc', label: '付 1 金币让雇佣兵参战（+3）', rate: 0.1 };
    const close = fightDecision(0.42, 0.42, 6, 6, [merc]);
    close.options = close.options.filter((o) => o.v !== 'evade');
    expect(choose(g, close)).toBe('merc');
    const sure = fightDecision(0.97, 0.01, 12, 3, [merc]);
    sure.options = sure.options.filter((o) => o.v !== 'evade');
    expect(choose(g, sure)).toBe('roll');
  });
});

describe('命运重掷', () => {
  const rerollDecision = (now: { win: number; tie: number; lose: number }, after: { win: number; tie: number; lose: number }): Decision => ({
    seat: 0,
    tag: 'yesno',
    prompt: '你 7 对 龙 9，要不要花 1 点命运重掷攻击骰？',
    options: [{ v: 'yes', label: '重掷', rate: 0 }, { v: 'no', label: '接受', rate: 0 }],
    odds: { kind: 'reroll', vs: '龙', psychic: false, ...after, now },
  });

  it('要输、重掷有一半机会翻盘：重掷；已经赢了：不重掷', () => {
    const g = newGame();
    expect(choose(g, rerollDecision({ win: 0, tie: 0, lose: 1 }, { win: 0.5, tie: 0.17, lose: 0.33 }))).toBe('yes');
    expect(choose(g, rerollDecision({ win: 1, tie: 0, lose: 0 }, { win: 0.6, tie: 0.1, lose: 0.3 }))).toBe('no');
  });

  it('只剩 1 条生命：翻盘机会小也值得花命运', () => {
    const g = newGame();
    g.s.players[0].lives = 1;
    g.s.players[0].fate = 1;
    expect(choose(g, rerollDecision({ win: 0, tie: 0, lose: 1 }, { win: 0.17, tie: 0.17, lose: 0.66 }))).toBe('yes');
  });
});

describe('移动', () => {
  const moveDecision = (opts: string[], hint: Record<string, string> = {}): Decision => ({
    seat: 0,
    tag: 'move',
    prompt: '移动 3 格：去哪一格？',
    options: opts.map((v) => ({ v, label: v, hint: hint[v] })),
    spaces: opts,
  });

  it('只剩 1 条生命：不去有打不过的敌人的格子', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.space = 'o4';
    p.lives = 1;
    // o1 田野上有一条龙（力量 7）；o7 田野是空的
    g.s.spaces.o1.cards = [g.inst('dragon')];
    expect(choose(g, moveDecision(['o1', 'o7']))).toBe('o7');
  });

  it('只剩 1 条生命、没带水：不进沙漠', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.space = 'm7';
    p.lives = 1;
    p.str = 4;
    expect(choose(g, moveDecision(['m9', 'm5']))).toBe('m5');
  });

  it('打不过哨兵（力量 9）时不去哨兵桥硬闯', () => {
    const g = newGame();
    const p = g.s.players[0];
    p.space = 'o1';
    p.lives = 3;
    // 战士力量 4：过桥胜率很低
    expect(choose(g, moveDecision(['m3', 'o5'], { m3: '经哨兵桥过河（要先战胜哨兵）' }))).toBe('o5');
  });
});

describe('推荐选项和 AI 一致', () => {
  it('aiScores 的最高分就是（无扰动的）aiChoose 的选择', () => {
    const g = newGame();
    const decs = [fightDecision(0.1, 0.8, 3, 9), fightDecision(0.85, 0.08, 9, 3)];
    for (const d of decs) {
      const sc = aiScores(g, d)!;
      const best = d.options[sc.indexOf(Math.max(...sc))].v;
      expect(choose(g, d, 'master')).toBe(best);
    }
  });

  it('自对弈过程中每个决策都一致（抽查 300 步）', () => {
    const g = new Game({ seed: 11, options: { ...DEFAULT_OPTIONS }, seats: [0, 1, 2].map((k) => ({ name: `P${k}`, ai: true })), v: ENGINE_VERSION });
    g.aiRandom = () => 0;
    for (let i = 0; i < 300 && !g.over; i++) {
      const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
      const v = aiChoose(g, d, 'master');
      const sc = aiScores(g, d);
      if (sc && d.tag !== 'turnMenu') expect(sc[d.options.findIndex((o) => o.v === v)]).toBe(Math.max(...sc));
      g.submit(d.seat, v);
    }
  }, 30000);
});

describe('档位', () => {
  it('三个档位都能把一局打完', () => {
    for (const level of ['novice', 'adventurer', 'master'] as AiLevel[]) {
      const g = new Game({ seed: 21, options: { ...DEFAULT_OPTIONS }, seats: [0, 1, 2, 3].map((k) => ({ name: `P${k}`, ai: true })), v: ENGINE_VERSION });
      let steps = 0;
      while (!g.over && steps < 20000) {
        const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
        expect(g.submit(d.seat, aiChoose(g, d, level))).toBeNull();
        steps++;
      }
      expect(g.over).toBe(true);
    }
  }, 60000);
});
