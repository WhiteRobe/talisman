// 先驱者：每张牌的单元测试（通用逐张测试 + 预兆牌（到来时的立即效果、在场时的持续效果）+ 先驱者人偶 + 地形牌 + 神圣献祭）
import { describe, expect, it } from 'vitest';
import { packSuite } from './helpers/suite';
import { group } from './helpers/plan';
import { CARD, CARDS, census, drive, encounterCard, expectConserved, expectSane, pull, table } from './helpers/cardkit';
import { castSpellCard, useItemCard } from './helpers/spellkit';
import { terrainRun } from './helpers/terrainkit';
import { HARBINGER_OMEN_SETS } from '../src/data';
import { drawCards } from '../src/engine/encounter';

const PACKS = ['base', 'harbinger'];
const OMENS = group('harbinger.omens');
const TERRAIN = group('harbinger.terrain').map((id) => CARD[id]);

describe('先驱者', () => {
  packSuite('harbinger', { reactiveSpells: ['sacred_offering'] });

  describe('预兆牌：前一张预兆被弃掉后到来（立即效果），在场时（持续效果）过一个回合、打一场都不出错', () => {
    for (const id of OMENS) it(`${CARD[id].name}（${id}）`, () => {
      // 到来：顶部是另一张预兆，第一征兆弃掉它，这张成为新的顶部预兆
      const other = OMENS.find((x) => x !== id)!;
      const e = encounterCard('first_sign', { packs: PACKS, setup: (g) => {
        g.s.ext.omens = [other, id, ...OMENS.filter((x) => x !== id && x !== other).slice(0, 3)];
        g.s.ext.omenDiscard = [];
      } });
      if (e.r.thrown) throw e.r.thrown;
      expect((e.g.s.ext.omens as string[])[0], '成为顶部预兆').toBe(id);
      expectConserved(e.before, e.after, `${id} 到来`);
      expectSane(e.g, id);
      // 在场：拿它当顶部预兆，过一个回合、打一场、失去生命……
      const u = useItemCard(id, { packs: PACKS, grant: (g, p, c) => { g.s.ext.omens = [c.id, ...OMENS.filter((x) => x !== c.id).slice(0, 3)]; } });
      if (u.thrown) throw u.thrown;
      expectConserved(u.before, u.after, `${id} 在场`);
    });

    it('第三征兆弃掉最后一张预兆：末日降临，所有人都输（对局结束）', () => {
      const e = encounterCard('third_sign', { packs: PACKS, setup: (g) => { g.s.ext.omens = ['omen_doom']; } });
      expect(e.r.stop?.constructor.name).toBe('GameOver');
    });
  });

  it('先驱者人偶（harbinger_npc）：内域以外的角色抽到事件后，先驱者移到他所在的格子', () => {
    const g = table(PACKS);
    const p = g.s.players[0];
    g.s.adventure.push('angel');
    g.s.decks.harbinger!.push('angel');
    const before = census(g.s);
    const r = drive(g, drawCards(g, p, 1));
    expect(r.thrown).toBeUndefined();
    expect(g.s.ext.harbinger).toBe(p.space);
    expect(CARD.harbinger_npc.deck).toBe('omen');
    void before;
  });

  describe('地形牌：盖在一格上，这一格就按地形牌的文字结算', () => {
    for (const def of TERRAIN) it(`${def.name}（${def.id}）`, () => {
      const e = terrainRun(def.id, PACKS, { setup: (g, p) => { p.followers = [pull(g, 'guide')]; p.objects = [pull(g, 'p_sword')]; } });
      if (e.r.thrown) throw e.r.thrown;
      expect(e.name).toBe(def.name);
      expectConserved(e.before, e.after, def.id);
      expectSane(e.g, def.id);
    });
    it('不毛之地（terrain_barrens）：失去 1 条生命', () => {
      const e = terrainRun('terrain_barrens', PACKS);
      expect(e.p.lives).toBe(e.was.lives - 1);
    });
    it('陨坑（terrain_crater）：掷 4 获得 1 金币', () => {
      const e = terrainRun('terrain_crater', PACKS, { dice: [4] });
      expect(e.p.gold).toBe(e.was.gold + 1);
    });
  });

  it('神圣献祭（sacred_offering）：回合开始弃掉魔法物品或随从，恢复生命或命运', () => {
    const e = castSpellCard('sacred_offering', { setup: (g, p) => { p.followers = [pull(g, 'guide')]; p.lives = 2; } });
    if (e.thrown) throw e.thrown;
    expect(e.how).toBe('start');
    expect(e.p.followers).toHaveLength(0);
    expect(e.p.lives + e.p.fate).toBeGreaterThan(2 + 1);
  });

  describe('按卡面文字的定向断言', () => {
    it('第三征兆（third_sign）：每名角色失去 1 条生命', () => {
      const e = encounterCard('third_sign', { packs: PACKS, setup: (g) => { g.s.ext.omens = [...OMENS.slice(0, 4)]; } });
      expect(e.g.s.players.every((q) => q.lives === 4)).toBe(true);
    });
    it('第五征兆（fifth_sign）：每名角色失去全部命运', () => {
      const e = encounterCard('fifth_sign', { packs: PACKS, setup: (g) => { g.s.ext.omens = [...OMENS.slice(0, 4)]; for (const q of g.s.players) q.fate = 3; } });
      expect(e.g.s.players.every((q) => q.fate === 0)).toBe(true);
    });
    it('地狱之门（gates_of_hell）：抽 3 张先驱者牌加到这一格', () => {
      let n = 0;
      const e = encounterCard('gates_of_hell', { setup: (g) => { n = g.s.decks.harbinger!.length; } });
      expect(e.r.thrown).toBeUndefined();
      // 地狱之门本身也是从先驱者牌堆里拿出来的（-1），再抽 3 张
      expect(n - 1 - e.g.s.decks.harbinger!.length).toBe(3);
    });
  });
});
