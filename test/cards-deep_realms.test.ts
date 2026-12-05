// 深渊国度：逐张牌单元测试（通用逐张测试 + 定向断言）
import { describe, expect, it } from 'vitest';
import { packSuite } from './helpers/suite';
import { encounterCard, pull } from './helpers/cardkit';

describe('深渊国度', () => {
  packSuite('deep_realms');

  describe('按卡面文字的定向断言', () => {
    it('坠石（falling_slab）：随机杀死 1 名随从，并失去 1 条生命', () => {
      const e = encounterCard('falling_slab', { setup: (g, p) => { p.followers = [pull(g, 'guide')]; } });
      expect(e.p.followers).toHaveLength(0);
      expect(e.p.lives).toBe(4);
    });
    it('双子魔（geminax）：2 颗骰之和为奇数，失去 1 条生命和下一回合；偶数无事', () => {
      const odd = encounterCard('geminax', { dice: [1, 2] });
      expect(odd.p.lives).toBe(4);
      expect(odd.p.miss).toBe(1);
      const even = encounterCard('geminax', { dice: [1, 3] });
      expect(even.p.lives).toBe(5);
    });
    it('图灵之谜（turings_enigma）：三颗各不相同就解开，弃掉此牌', () => {
      const e = encounterCard('turings_enigma', { dice: [1, 2, 3] });
      expect(e.p.lives).toBe(5);
      expect(e.at).toBe('gone');
    });
  });
});
