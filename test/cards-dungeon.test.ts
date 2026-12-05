// 地下城：每张牌的单元测试（通用逐张测试 + 通用时机放不出去的法术 + 按卡面文字的定向断言）
import { describe, expect, it } from 'vitest';
import { packSuite } from './helpers/suite';
import { drive, encounterCard, fixDice, pull, table, choose } from './helpers/cardkit';
import { resolveCards } from '../src/engine/encounter';
import { castSpell } from '../src/engine/game';

const PACKS = ['base', 'dungeon'];

/** 0 号座位和龙（力量 7）战斗、必输的局面 */
function losingFight(spell: string, fate = 0) {
  const g = table(PACKS);
  const p = g.s.players[0];
  p.craft = 3;
  p.fate = fate;
  p.spells = [pull(g, spell)];
  p.castMax = 1;
  fixDice(g, [], 3);
  const dragon = pull(g, 'dragon');
  g.s.spaces[p.space].cards.push(dragon);
  return { g, p, dragon };
}

describe('地下城', () => {
  packSuite('dungeon', { reactiveSpells: ['divine_intervention', 'spell_call', 'twist_of_fate'] });

  describe('通用时机放不出去的法术（各按触发条件施放）', () => {
    it('神助（divine_intervention）：战斗落败时施放，改成平手、不失去生命', () => {
      const { g, p, dragon } = losingFight('divine_intervention');
      const r = drive(g, resolveCards(g, p, { blocked: false }), (d) => (d.prompt.includes('神助') ? 'yes' : undefined));
      expect(r.thrown).toBeUndefined();
      expect(p.lives).toBe(5);
      expect(g.s.spaces[p.space].cards).toContain(dragon);
      expect(g.s.spellDiscard).toContain('divine_intervention');
    });

    it('命运逆转（twist_of_fate）：花命运重掷时施放，自己定点数（定 6 就赢了龙）', () => {
      const { g, p } = losingFight('twist_of_fate', 1);
      p.str = 2; // 5 + 6 = 11 > 龙 7 + 3
      const r = drive(g, resolveCards(g, p, { blocked: false }), (d) => (d.prompt.includes('重掷') && d.tag === 'yesno' ? 'yes' : d.prompt.includes('命运逆转') ? 'yes' : d.prompt === '要几点？' ? '6' : undefined));
      expect(r.thrown).toBeUndefined();
      expect(p.trophies.map((t) => t.id)).toEqual(['dragon']);
      expect(p.fate).toBe(0);
      expect(g.s.spellDiscard).toContain('twist_of_fate');
    });

    it('夺咒（spell_call）：别人施放法术后立即施放，把那个法术拿走', () => {
      const g = table(PACKS);
      const [p, q] = g.s.players;
      p.craft = 3;
      p.spells = [pull(g, 'spell_call')];
      q.craft = 3;
      q.lives = 2;
      q.spells = [pull(g, 'healing')];
      q.castMax = 1;
      g.s.active = q.seat;
      const r = drive(g, castSpell(g, q, q.spells[0]), (d) => (d.seat === p.seat && d.prompt.includes('夺咒') ? 'yes' : undefined));
      expect(r.thrown).toBeUndefined();
      expect(p.spells.map((x) => x.id)).toEqual(['healing']);
      expect(g.s.spellDiscard).toContain('spell_call');
      expect(g.s.spellDiscard).not.toContain('healing');
    });
  });

  describe('按卡面文字的定向断言', () => {
    it('绿雾（green_mist）：弃掉所有盔甲和武器', () => {
      const e = encounterCard('green_mist', { setup: (g, p) => { p.objects = [pull(g, 'p_sword'), pull(g, 'p_helmet'), pull(g, 'p_water_bottle')]; } });
      expect(e.p.objects.map((o) => o.id)).toEqual(['p_water_bottle']);
    });
    it('魔镜（magic_mirror）：获得 1 个法术', () => {
      expect(encounterCard('magic_mirror').p.spells).toHaveLength(1);
    });
    it('移墙（sliding_walls）：2 颗骰高于力量失去 1 条生命，否则无事', () => {
      expect(encounterCard('sliding_walls', { dice: [5, 6] }).p.lives).toBe(4);
      expect(encounterCard('sliding_walls', { dice: [1, 1] }).p.lives).toBe(5);
    });
    it('独行矮人（lone_dwarf）：掷 4 获得 1 金币、掷 3 失去 1 金币、掷 6 成为随从', () => {
      const four = encounterCard('lone_dwarf', { dice: [4] });
      expect(four.p.gold).toBe(four.was.gold + 1);
      const three = encounterCard('lone_dwarf', { dice: [3] });
      expect(three.p.gold).toBe(three.was.gold - 1);
      expect(encounterCard('lone_dwarf', { dice: [6] }).p.followers.map((f) => f.id)).toEqual(['lone_dwarf']);
    });
    it('塌方（cave_in）：地下城里的角色掷 1–2 失去 1 条生命、3–4 失去下一回合', () => {
      expect(encounterCard('cave_in', { dice: [1] }).p.lives).toBe(4);
      expect(encounterCard('cave_in', { dice: [3] }).p.miss).toBe(1);
    });
    it('武器匠（weaponsmith）：免费从购买牌堆挑 1 件武器，随后离去', () => {
      const e = encounterCard('weaponsmith', { pick: choose('', '剑') });
      expect(e.p.objects.some((o) => o.id === 'p_sword' || o.id === 'p_axe')).toBe(true);
      expect(e.at).toBe('gone');
    });
    it('命运姐妹（sister_of_fate）：补回至多 2 点命运，留在格上', () => {
      const e = encounterCard('sister_of_fate', { setup: (g, p) => { p.fate = 1; } });
      expect(e.p.fate).toBe(3);
      expect(e.at).toBe(`space:${e.space}`);
    });
  });
});
