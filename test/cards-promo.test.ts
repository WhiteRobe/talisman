// 促销卡：逐张牌单元测试（通用逐张测试 + 定向断言；两张替代结局见 endings.test.ts）
import { describe, expect, it } from 'vitest';
import { packSuite } from './helpers/suite';
import { encounterCard } from './helpers/cardkit';

describe('促销卡', () => {
  packSuite('promo');

  describe('按卡面文字的定向断言', () => {
    it('教官（instructor）：付 3 金币失去一回合，获得 1 点力量或智力；留在格上', () => {
      const e = encounterCard('instructor', { setup: (g, p) => { p.gold = 3; }, pick: (d) => (d.tag === 'yesno' ? 'yes' : d.options.find((o) => o.label.includes('力量') || o.v === 'str' || o.v === '1')?.v) });
      expect(e.p.gold).toBe(0);
      expect(e.p.miss).toBe(1);
      expect(e.p.str + e.p.craft).toBe(1);
      expect(e.at).toBe(`space:${e.space}`);
    });
    it('二重身（doppelganger）：力量总值始终与对手相同；杀死它获得 1 点力量、弃掉不留作战利品', () => {
      const e = encounterCard('doppelganger', { setup: (g, p) => { p.fate = 0; const q = [6, 1]; g.d6 = () => q.shift() ?? 3; } });
      expect(e.p.str).toBe(e.was.str + 1);
      expect(e.p.trophies).toHaveLength(0);
      expect(e.at).toBe('gone');
    });
  });
});
