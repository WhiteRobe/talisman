// 冥界：逐张牌单元测试（通用逐张测试 + 定向断言；三张替代结局见 endings.test.ts）
import { describe, expect, it } from 'vitest';
import { packSuite } from './helpers/suite';
import { encounterCard, pull } from './helpers/cardkit';

describe('冥界', () => {
  packSuite('nether_realm');

  describe('按卡面文字的定向断言', () => {
    it('火咒师（pyrochanter）：弃掉你的全部物品，本区域所有角色失去 1 条生命', () => {
      const e = encounterCard('pyrochanter', { setup: (g, p) => { p.objects = [pull(g, 'p_sword')]; } });
      expect(e.p.objects).toHaveLength(0);
      expect(e.g.s.players.every((q) => q.lives === 4)).toBe(true);
    });
    it('水咒师（hydrochanter）：弃掉你的全部随从', () => {
      const e = encounterCard('hydrochanter', { setup: (g, p) => { p.followers = [pull(g, 'guide')]; } });
      expect(e.p.followers).toHaveLength(0);
    });
    it('死咒师（necrochanter）：所有区域的所有角色各失去 1 条生命', () => {
      const e = encounterCard('necrochanter', { setup: (g) => { g.s.players[2].space = 'm5'; } });
      expect(e.g.s.players.every((q) => q.lives === 4)).toBe(true);
    });
    it('哥布林婴儿（goblin_baby）：每个区域的怪物都移到这一格', () => {
      const e = encounterCard('goblin_baby', { setup: (g) => { g.s.spaces.o9.cards.push(pull(g, 'ogre')); } });
      expect(e.g.s.spaces.o9.cards).toHaveLength(0);
      expect(e.g.s.spaces[e.space].cards.some((c) => c.id === 'ogre') || e.p.trophies.some((c) => c.id === 'ogre')).toBe(true);
    });
  });
});
