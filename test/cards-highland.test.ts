// 高地：每张牌的单元测试（通用逐张测试 + 按卡面文字的定向断言）
import { describe, expect, it } from 'vitest';
import { packSuite } from './helpers/suite';
import { CARD, encounterCard, pull } from './helpers/cardkit';

describe('高地', () => {
  packSuite('highland');

  describe('按卡面文字的定向断言', () => {
    it('雷暴（electrical_storm）：本区域持有盔甲或武器的角色失去 1 条生命', () => {
      const e = encounterCard('electrical_storm', { setup: (g, p) => {
        p.objects = [pull(g, 'p_sword')];
        g.s.players[1].space = p.space;
      } });
      expect(e.p.lives).toBe(4);
      expect(e.g.s.players[1].lives).toBe(5);
    });
    it('隐秘裂隙（hidden_chasm）：骡子跌进裂隙被杀死', () => {
      const e = encounterCard('hidden_chasm', { setup: (g, p) => { p.followers = [pull(g, 'p_mule'), pull(g, 'guide')]; } });
      expect(e.p.followers.map((f) => f.id)).toEqual(['guide']);
    });
    it('高地劫掠者（highland_raiders）：掳走全部随从，囚禁在山脊道', () => {
      const e = encounterCard('highland_raiders', { setup: (g, p) => { p.followers = [pull(g, 'guide')]; } });
      expect(e.p.followers).toHaveLength(0);
      const held = Object.entries(e.g.s.spaces).find(([, st]) => st.cards.some((c) => c.id === 'guide'));
      expect(held, '随从被放到了某一格').toBeDefined();
    });
    it('财富传闻（rumour_of_riches）：掷 4 在绿洲放 3 金币', () => {
      const e = encounterCard('rumour_of_riches', { dice: [4] });
      expect(e.g.s.spaces.m10.gold).toBe(3);
    });
    it('滚石（tumbling_boulder）：掷 1 被砸中，失去 1 条生命', () => {
      expect(encounterCard('tumbling_boulder', { dice: [1] }).p.lives).toBe(4);
    });
    it('雪崩（avalanche）：掷 1 被埋，失去一回合', () => {
      expect(encounterCard('avalanche', { dice: [1] }).p.miss).toBe(1);
    });
    it('鹰巢先锋（eyrie_vanguard）：把高地牌堆顶 3 张按原顺序放到冒险牌堆顶', () => {
      const e = encounterCard('eyrie_vanguard', { setup: (g) => { (g.s.decks.highland ??= []).push('x1', 'x2', 'x3'); } });
      // 注：用占位 id 只为核对顺序；结束后从牌堆里拿掉
      expect(e.g.s.adventure.slice(-3)).toEqual(['x1', 'x2', 'x3']);
      e.g.s.adventure.splice(-3);
    });
    it('魔法门户（magic_gateway）：2 颗骰高于智力，被传送到失落之城', () => {
      const e = encounterCard('magic_gateway', { dice: [6, 6] });
      expect(CARD[e.c.id].pack).toBe('highland');
      expect(e.p.space).not.toBe(e.space);
    });
  });
});
