// 收割者：每张牌的单元测试（通用逐张测试 + 术士任务卡 + 通用时机放不出去的法术 + 按卡面文字的定向断言）
import { describe, expect, it } from 'vitest';
import { packSuite } from './helpers/suite';
import { drive, encounterCard, pull, table, CARD } from './helpers/cardkit';
import { preferCard } from './helpers/spellkit';
import { questRun } from './helpers/questkit';
import { drawCards, resolveCards } from '../src/engine/encounter';
import { immobilityWindow } from '../src/engine/spells';

const PACKS = ['base', 'reaper'];

describe('收割者', () => {
  packSuite('reaper', { reactiveSpells: ['alteration', 'reflection', 'resurrection'] });

  describe('术士任务卡：接下 → 凑齐条件 → 完成并拿到护符', () => {
    it('夺取另一名角色的 1 条生命（q_life）', () => {
      questRun('q_life', (g, p, q) => { q.lifeTaken = true; }, { packs: PACKS });
    });
    it('杀死 1 个敌人（q_enemy）', () => {
      questRun('q_enemy', (g, p, q) => { q.kills = 1; }, { packs: PACKS });
    });
    it('交出 1 名随从（q_follower）：随从被弃掉', () => {
      const r = questRun('q_follower', (g, p) => { p.followers = [pull(g, 'guide')]; }, { packs: PACKS });
      expect(r.p.followers).toHaveLength(0);
    });
    it('交出 3 金币（q_gold3）', () => {
      const r = questRun('q_gold3', (g, p) => { p.gold = 4; }, { packs: PACKS, pre: (g, p) => { p.gold = 2; } });
      expect(r.p.gold).toBe(1);
    });
    it('交出 2 金币（q_gold2）', () => {
      const r = questRun('q_gold2', (g, p) => { p.gold = 2; }, { packs: PACKS, pre: (g, p) => { p.gold = 1; } });
      expect(r.p.gold).toBe(0);
    });
    it('交出 1 件魔法物品（q_magic）', () => {
      const r = questRun('q_magic', (g, p) => { p.objects = [pull(g, 'amulet')]; }, { packs: PACKS });
      expect(r.p.objects.map((o) => o.id)).toEqual(['talisman_card']);
    });
    it('交出 1 个法术（q_spell）', () => {
      const r = questRun('q_spell', (g, p) => { p.spells = [pull(g, 'healing')]; }, { packs: PACKS });
      expect(r.p.spells).toHaveLength(0);
      expect(r.g.s.spellDiscard).toContain('healing');
    });
    it('交出 1 点命运（q_fate）', () => {
      const r = questRun('q_fate', (g, p) => { p.fate = 2; }, { packs: PACKS });
      expect(r.p.fate).toBe(1);
    });
    it('交出 5 点力量战利品（q_trophy_str）：一张食人魔（5）就够', () => {
      const r = questRun('q_trophy_str', (g, p) => { p.trophies = [pull(g, 'ogre'), pull(g, 'goblin')]; }, { packs: PACKS, pre: (g, p) => { p.trophies = [pull(g, 'wolf')]; } });
      expect(r.p.trophies.map((t) => t.id).sort()).toEqual(['goblin']);
    });
    it('交出 5 点技巧战利品（q_trophy_craft）', () => {
      const r = questRun('q_trophy_craft', (g, p) => { p.trophies = [pull(g, 'spectre'), pull(g, 'shadow')]; }, { packs: PACKS });
      expect(r.p.trophies).toHaveLength(0);
    });
    it('前往城市（q_city）：停在城市就完成', () => {
      questRun('q_city', (g, p) => { p.space = 'o12'; }, { packs: PACKS });
    });
    it('前往诅咒林地（q_glade）', () => {
      questRun('q_glade', (g, p) => { p.space = 'm4'; }, { packs: PACKS });
    });
  });

  describe('通用时机放不出去的法术（各按触发条件施放）', () => {
    it('改易（alteration）：抽到冒险牌后施放，弃掉 1 张不想遭遇的再抽 1 张', () => {
      const g = table(PACKS);
      const p = g.s.players[0];
      p.craft = 3;
      p.spells = [pull(g, 'alteration')];
      p.castMax = 1;
      g.s.adventure.push('bag_of_gold', 'ogre');
      const r = drive(g, drawCards(g, p, 1), (d) => d.options.find((o) => o.label.includes('食人魔'))?.v);
      expect(r.thrown).toBeUndefined();
      expect(g.s.spaces[p.space].cards.map((c) => c.id)).toEqual(['bag_of_gold']);
      expect(g.s.advDiscard).toContain('ogre');
      expect(g.s.spellDiscard).toContain('alteration');
    });

    it('反射（reflection）：别人对你施放定身术时弹回去，施法者失去下一回合', () => {
      const g = table(PACKS);
      const [p, q] = g.s.players;
      p.craft = 3;
      p.spells = [pull(g, 'reflection')];
      // 回合开始时持有的法术数（自己回合里施法次数的上限）
      p.castMax = 1;
      q.spells = [pull(g, 'immobility')];
      q.craft = 3;
      g.s.active = p.seat;
      const r = drive(g, immobilityWindow(g, p), (d) => (d.seat === q.seat ? preferCard(CARD.immobility.name)(d) : d.options.find((o) => o.v === 'reflect')?.v));
      expect(r.thrown).toBeUndefined();
      expect(r.value).toBe(false);
      expect(q.miss).toBe(1);
      expect(p.spells).toHaveLength(0);
      expect(g.s.spellDiscard).toEqual(expect.arrayContaining(['reflection', 'immobility']));
    });

    it('复生（resurrection）：别人刚要杀死敌人时施放，算作平手、敌人留下', () => {
      const g = table(PACKS);
      const [p, q] = g.s.players;
      p.str = 20;
      q.craft = 3;
      q.spells = [pull(g, 'resurrection')];
      const ogre = pull(g, 'ogre');
      g.s.spaces[p.space].cards.push(ogre);
      const r = drive(g, resolveCards(g, p, { blocked: false }), (d) => (d.seat === q.seat ? d.options.find((o) => o.v === 'yes')?.v : undefined));
      expect(r.thrown).toBeUndefined();
      expect(g.s.spaces[p.space].cards).toContain(ogre);
      expect(p.trophies).toHaveLength(0);
      expect(g.s.spellDiscard).toContain('resurrection');
    });
  });

  describe('按卡面文字的定向断言', () => {
    it('愚人金（fools_gold）：弃掉全部金币', () => {
      expect(encounterCard('fools_gold', { setup: (g, p) => { p.gold = 7; } }).p.gold).toBe(0);
    });
    it('巡逻队（patrol）：押回起始格（矮人：峭壁旁的 o8）', () => {
      expect(encounterCard('patrol').p.space).toBe('o8');
    });
    it('宵禁（curfew）：版图上正面朝上的陌生人都弃掉', () => {
      const e = encounterCard('curfew', { setup: (g) => { g.s.spaces.o5.cards.push(pull(g, 'healer')); } });
      expect(e.g.s.spaces.o5.cards).toHaveLength(0);
      expect(e.g.s.advDiscard).toContain('healer');
    });
    it('歇业（closed_shop）：版图上正面朝上的地点都弃掉', () => {
      const e = encounterCard('closed_shop', { setup: (g) => { g.s.spaces.o5.cards.push(pull(g, 'magic_stream')); } });
      expect(e.g.s.spaces.o5.cards).toHaveLength(0);
    });
    it('偷马贼（horse_thief）：骡子连同此牌一起弃掉', () => {
      const e = encounterCard('horse_thief', { setup: (g, p) => { p.followers = [pull(g, 'p_mule')]; } });
      expect(e.p.followers).toHaveLength(0);
      expect(e.g.s.purchase.p_mule).toBeGreaterThan(0);
    });
    it('星象合（astral_conjunction）：每名角色可以获得 1 个法术（若技巧允许）', () => {
      const e = encounterCard('astral_conjunction');
      // 矮人技巧 3：上限 1 个
      for (const q of e.g.s.players) expect(q.spells).toHaveLength(1);
    });
  });
});
