import { describe, expect, it } from 'vitest';
import { Game, ENGINE_VERSION } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS } from '../src/engine/types';
import { HARBINGER_OMEN_SETS } from '../src/data';
import { craft, isCursed, spaceAt, spellLimit, strength } from '../src/engine/stats';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));
function newGame(seed: number, ending = 'command') {
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs: ['base', 'harbinger'], ending }, seats: seats(4), v: ENGINE_VERSION });
  // AI 的随机性也固定下来，整局测试可重复（否则偶尔会走进“没有魔法的世界”下谁也上不了王冠的僵局）
  let r = seed >>> 0 || 1;
  g.aiRandom = () => ((r = (r * 1103515245 + 12345) >>> 0) / 4294967296);
  return g;
}

/** 让 AI 一直走到某个条件成立（或结束） */
function runUntil(g: Game, stop: () => boolean, max = 60000) {
  for (let i = 0; i < max && !g.over && !stop(); i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    expect(g.submit(d.seat, aiChoose(g, d))).toBeNull();
  }
}

describe('先驱者规则', () => {
  it('开局：随机一套预兆叠成预兆牌堆（预言在最上），先驱者在先驱者卡上', () => {
    const g = newGame(11);
    const set = g.s.ext.omenSet as keyof typeof HARBINGER_OMEN_SETS;
    expect(g.s.ext.omens).toEqual(HARBINGER_OMEN_SETS[set]);
    expect((g.s.ext.omens as string[])[0]).toMatch(/^omen_prophecy_/);
    expect(g.s.ext.harbinger).toBeNull();
    expect(g.s.decks.harbinger).toHaveLength(75);
  });

  it('地形牌：与版图格不同名的地形按地形牌结算，泥沼按泥沼格', () => {
    const g = newGame(12);
    g.s.ext.terrain = { o1: 'terrain_barrens', o3: 'terrain_bog' };
    expect(spaceAt(g.s, 'o1').kind).toBe('terrain_barrens');
    expect(spaceAt(g.s, 'o1').name).toBe('不毛之地');
    expect(spaceAt(g.s, 'o3').kind).toBe('bog');
    expect(spaceAt(g.s, 'o3').draw).toBe(1);
  });

  it('受诅咒关键字', () => {
    expect(isCursed('white_maiden')).toBe(true);
    expect(isCursed('the_apocrypha')).toBe(true);
    expect(isCursed('sword')).toBe(false);
  });

  it('星辰连珠的预兆改变法术上限；黑色星盘无视预兆', () => {
    const g = newGame(13);
    runUntil(g, () => g.s.phase === 'play');
    const p = g.s.players[0];
    const base = spellLimit(g.s, p);
    g.s.ext.omens = ['omen_power_overwhelming'];
    expect(spellLimit(g.s, p)).toBe(base + 2);
    g.s.ext.omens = ['omen_world_without_magic'];
    expect(spellLimit(g.s, p)).toBe(0);
    p.objects.push({ uid: 9999, id: 'black_astrolabe' });
    expect(spellLimit(g.s, p)).toBe(base);
  });

  it('天界使者智力 = 命运，附身者力量 = 生命', () => {
    const g = newGame(14);
    runUntil(g, () => g.s.phase === 'play');
    const p = g.s.players[0];
    p.char = 'celestial';
    p.fate = 6;
    p.craft = 0;
    expect(craft(g.s, p)).toBe(6);
    p.char = 'possessed';
    p.lives = 7;
    p.str = 1;
    expect(strength(g.s, p)).toBe(8);
  });

  it('最后一张预兆被弃掉时所有角色都输了（整局能跑完）', () => {
    for (const seed of [21, 22, 23]) {
      const g = newGame(seed);
      runUntil(g, () => false);
      expect(g.over).toBe(true);
      if (g.s.winner === null) expect((g.s.ext.omens as string[]).length).toBe(0);
    }
  });
});
