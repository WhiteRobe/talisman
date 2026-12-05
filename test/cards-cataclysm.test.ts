// 大灾变：每张牌的单元测试（通用逐张测试 + 遗物 + 居民 + 地形牌 + 6 张术士任务 + 守财奴之握 / 回收 + 定向断言）
import { describe, expect, it } from 'vitest';
import { packSuite } from './helpers/suite';
import { group } from './helpers/plan';
import { CARD, CARDS, census, drive, encounterCard, expectConserved, expectSane, pull, table } from './helpers/cardkit';
import { preferCard } from './helpers/spellkit';
import { terrainRun } from './helpers/terrainkit';
import { acceptQuest, drawCards, encounterPhase, questCheck, resolveCards } from '../src/engine/encounter';
import { characterBattle } from '../src/engine/combat';
import type { Game } from '../src/engine/game';
import type { Player } from '../src/engine/types';

const PACKS = ['base', 'cataclysm'];
const REMNANTS = group('cataclysm.remnants').map((id) => CARD[id]);
const DENIZENS = group('cataclysm.denizens').map((id) => CARD[id]);
const TERRAIN = group('cataclysm.terrain').map((id) => CARD[id]);

/** 0 号座位站在 o1：遗物面朝下放在这一格，角色停下时翻开并遭遇 */
function remnantRun(id: string, setup?: (g: Game, p: Player) => void) {
  const g = table(PACKS);
  const p = g.s.players[0];
  p.space = 'o1';
  const deck = g.s.decks.remnant!;
  if (deck.includes(id)) deck.splice(deck.lastIndexOf(id), 1);
  const rem = (g.s.ext.remnants ??= {}) as Record<string, string[]>;
  rem.o1 = [id];
  setup?.(g, p);
  const before = census(g.s);
  const r = drive(g, encounterPhase(g, p));
  return { g, p, r, before, after: census(g.s) };
}

/** 6 张大灾变术士任务：触发方式各不相同 */
const TRIGGERS: Record<string, (g: Game, p: Player) => void> = {
  q_cx_witness_strange: (g, p) => { g.s.spaces[p.space].cards.push(pull(g, 'angel')); drive(g, resolveCards(g, p, { blocked: false })); },
  q_cx_champion_of_the_people: (g, p) => { g.s.spaces[p.space].cards.push(pull(g, 'healer')); drive(g, resolveCards(g, p, { blocked: false })); },
  q_cx_face_thy_rivals: (g, p) => { const q = g.s.players[1]; q.space = p.space; drive(g, characterBattle(g, p, q, false)); },
  q_cx_hunt_them_down: (g, p) => { g.s.spaces[p.space].cards.push(pull(g, 'goblin')); drive(g, resolveCards(g, p, { blocked: false })); },
  q_cx_travel_the_world: (g, p) => { g.s.spaces[p.space].cards.push(pull(g, 'magic_stream')); drive(g, resolveCards(g, p, { blocked: false })); },
  q_cx_unveil_treasures: (g, p) => { g.s.spaces[p.space].cards = []; g.s.adventure.push('sword'); drive(g, drawCards(g, p, 1)); },
};

describe('大灾变', () => {
  packSuite('cataclysm', { reactiveSpells: ['misers_grasp', 'reclamation'] });

  describe('遗物：面朝下放在格子上，角色停下时翻开并遭遇', () => {
    for (const def of REMNANTS) it(`${def.name}（${def.id}）`, () => {
      const e = remnantRun(def.id, (g, p) => { p.objects = [pull(g, 'p_sword')]; p.followers = [pull(g, 'guide')]; p.trophies = [pull(g, 'goblin')]; });
      if (e.r.thrown) throw e.r.thrown;
      expect(((e.g.s.ext.remnants as Record<string, string[]>).o1 ?? []), '遗物翻开了').toHaveLength(0);
      expect(e.g.s.log.some((l) => l.t.includes(`遗物翻开了：【${def.name}】`))).toBe(true);
      expectConserved(e.before, e.after, def.id);
      expectSane(e.g, def.id);
    });
    it('潜藏之力（hidden_power）：获得 2 点力量或 2 点技巧', () => {
      const e = remnantRun('hidden_power');
      expect(e.p.str + e.p.craft).toBe(2);
    });
  });

  describe('居民：定居点抽 1 张居民牌加到这一格并拜访', () => {
    for (const def of DENIZENS) it(`${def.name}（${def.id}）`, () => {
      const e = terrainRun('terrain_settlement', PACKS, { setup: (g, p) => {
        const d = g.s.decks.denizen!;
        if (d.includes(def.id)) d.splice(d.lastIndexOf(def.id), 1);
        d.push(def.id);
        p.gold = 3;
        p.objects = [pull(g, 'p_sword')];
      } });
      if (e.r.thrown) throw e.r.thrown;
      expect(e.g.s.log.some((l) => l.t.includes(def.name)), '拜访了这名居民').toBe(true);
      expectConserved(e.before, e.after, def.id);
      expectSane(e.g, def.id);
    });
  });

  describe('地形牌', () => {
    for (const def of TERRAIN) it(`${def.name}（${def.id}）`, () => {
      const e = terrainRun(def.id, PACKS);
      if (e.r.thrown) throw e.r.thrown;
      expect(e.name).toBe(def.name);
      expectConserved(e.before, e.after, def.id);
      expectSane(e.g, def.id);
    });
  });

  describe('术士任务：每次触发放 1 个命运标记，满 2 个完成并拿护符', () => {
    it('6 张任务都有触发方式', () => expect(Object.keys(TRIGGERS).sort()).toEqual([...group('cataclysm.quests')].sort()));
    for (const [id, trigger] of Object.entries(TRIGGERS)) it(`${CARD[id].name}（${id}）`, () => {
      const g = table(PACKS, { variants: ['quests'] });
      const p = g.s.players[0];
      p.str = 10;
      g.s.quests = g.s.quests.filter((x) => x !== id);
      drive(g, acceptQuest(g, p, id));
      expect(p.quest?.id).toBe(id);
      trigger(g, p);
      expect(p.quest?.visited?.filter((x) => x === 'cxtok').length, '触发一次放 1 个标记').toBe(1);
      p.quest!.visited!.push('cxtok');
      p.space = 'o1';
      const r = drive(g, questCheck(g, p));
      expect(r.thrown).toBeUndefined();
      expect(p.quest).toBeNull();
      expect(p.objects.some((o) => CARD[o.id].deck === 'talisman'), '拿到大灾变护符牌堆的护符').toBe(true);
    });
  });

  describe('通用时机放不出去的法术', () => {
    it('守财奴之握（misers_grasp）：别人要拿走你的物品时施放，抵消并反过来拿他 1 件', () => {
      const g = table(PACKS);
      const [p, q] = g.s.players;
      p.craft = 3;
      p.spells = [pull(g, 'misers_grasp')];
      const sword = pull(g, 'p_sword');
      p.objects = [sword];
      q.objects = [pull(g, 'p_helmet')];
      // q 的回合里拿：p 不是当前角色，可以施放 1 次
      g.s.active = q.seat;
      const r = drive(g, g.takeFrom(q, p, sword), preferCard(CARD.misers_grasp.name, p.seat));
      expect(r.thrown).toBeUndefined();
      expect(p.objects.map((o) => o.id).sort()).toEqual(['p_helmet', 'p_sword']);
      expect(q.objects).toHaveLength(0);
    });

    it('回收（reclamation）：有人即将抽冒险牌时施放，从弃牌堆拿 1 张放到牌堆顶', () => {
      const g = table(PACKS);
      const [p, q] = g.s.players;
      q.craft = 3;
      q.spells = [pull(g, 'reclamation')];
      g.s.advDiscard.push('bag_of_gold');
      const r = drive(g, drawCards(g, p, 1), (d) => (d.seat === q.seat ? d.options.find((o) => o.label.includes('一袋金币'))?.v ?? preferCard(CARD.reclamation.name)(d) : undefined));
      expect(r.thrown).toBeUndefined();
      expect(g.s.spellDiscard).toContain('reclamation');
      expect(g.s.spaces[p.space].cards.map((c) => c.id).concat(g.s.advDiscard.slice(-1))).toContain('bag_of_gold');
    });
  });

  describe('按卡面文字的定向断言', () => {
    it('重生（rebirth）：每名角色生命、命运都回满', () => {
      const e = encounterCard('rebirth', { setup: (g) => { for (const q of g.s.players) { q.lives = 1; q.fate = 0; } } });
      for (const q of e.g.s.players) {
        expect(q.lives).toBe(5);
        expect(q.fate).toBe(5);
      }
    });
    it('魔法凋零（dead_magic）：接下来 3 轮不能施法、不能用魔法物品', () => {
      const e = encounterCard('dead_magic');
      expect((e.g.s.ext.deadMagic as number) - e.g.s.round).toBeGreaterThanOrEqual(2);
    });
    it('神圣赐福（divine_blessings）：自己获得 1 点力量或技巧，另一名角色力量、技巧各 +1', () => {
      const e = encounterCard('divine_blessings');
      expect(e.p.str + e.p.craft - e.was.str - e.was.craft).toBe(1);
      const others = e.g.s.players.slice(1);
      expect(others.some((q) => q.str === 1 && q.craft === 1)).toBe(true);
    });
    it('天启风暴（apocalypse_storm）：弃掉有角色的区域里所有正面朝上的冒险牌', () => {
      const e = encounterCard('apocalypse_storm', { setup: (g) => { g.s.spaces.o5.cards.push(pull(g, 'ogre')); } });
      expect(e.g.s.spaces.o5.cards).toHaveLength(0);
    });
  });
});
