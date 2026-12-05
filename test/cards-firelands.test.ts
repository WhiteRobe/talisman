// 火焰之地：每张牌的单元测试（通用逐张测试 + 地形牌 + 烈火报复 / 复原世界 + 定向断言）
import { describe, expect, it } from 'vitest';
import { packSuite } from './helpers/suite';
import { group } from './helpers/plan';
import { CARD, REG, drive, encounterCard, expectConserved, expectSane, fixDice, pull, table } from './helpers/cardkit';
import { castSpellCard } from './helpers/spellkit';
import { terrainRun } from './helpers/terrainkit';
import { resolveCards } from '../src/engine/encounter';
import { attackBase, hookBonus } from '../src/engine/combat';
import { hero } from './helpers/charkit';

const PACKS = ['base', 'firelands'];
const TERRAIN = group('firelands.terrain').map((id) => CARD[id]);

describe('火焰之地', () => {
  packSuite('firelands', { reactiveSpells: ['fiery_retribution', 'restore_the_world'] });

  describe('地形牌：盖在一格上，这一格就按地形牌的文字结算', () => {
    for (const def of TERRAIN) it(`${def.name}（${def.id}）`, () => {
      const e = terrainRun(def.id, PACKS);
      if (e.r.thrown) throw e.r.thrown;
      expect(e.name, '格子名字换成地形牌').toBe(def.name);
      expectConserved(e.before, e.after, def.id);
      expectSane(e.g, def.id);
    });

    it('沙漠地形（terrain_desert）：失去 1 条生命，再抽 1 张牌', () => {
      const e = terrainRun('terrain_desert', PACKS, { setup: (g) => { g.s.adventure.push('bag_of_gold'); } });
      expect(e.p.lives).toBe(e.was.lives - 1);
      expect(e.p.gold).toBe(e.was.gold + 1);
    });
    it('森林地形（terrain_forest）：掷 6 获得 1 点技巧；掷 2 迷路失去下一回合', () => {
      const six = terrainRun('terrain_forest', PACKS, { dice: [6] });
      expect(six.p.craft).toBe(six.was.craft + 1);
      const two = terrainRun('terrain_forest', PACKS, { dice: [2] });
      expect(two.p.miss).toBe(two.was.miss + 1);
    });
    it('峭壁地形（terrain_crags）：掷 6 获得 1 点力量（矮人可以不掷骰：这里选掷）', () => {
      const e = terrainRun('terrain_crags', PACKS, { dice: [6], pick: (d) => (d.tag === 'yesno' ? 'yes' : undefined) });
      expect(e.p.str).toBe(e.was.str + 1);
    });
  });

  describe('通用时机放不出去的法术', () => {
    it('复原世界（restore_the_world）：回合开始对本区域有地形牌的一格施放，地形牌移除', () => {
      const e = castSpellCard('restore_the_world', { setup: (g) => {
        g.s.decks.terrain!.splice(g.s.decks.terrain!.indexOf('terrain_desert'), 1);
        (g.s.ext.terrain ??= {} as Record<string, string>);
        (g.s.ext.terrain as Record<string, string>).o3 = 'terrain_desert';
      } });
      if (e.thrown) throw e.thrown;
      expect(e.how).toBe('start');
      expect((e.g.s.ext.terrain as Record<string, string>).o3).toBeUndefined();
    });

    it('烈火报复（fiery_retribution）：战斗落败时施放，焚毁击败你的敌人（和自己的法术、物品、随从）', () => {
      const g = table(PACKS);
      const p = g.s.players[0];
      p.craft = 3;
      p.fate = 0;
      p.spells = [pull(g, 'fiery_retribution')];
      p.castMax = 1;
      p.objects = [pull(g, 'p_sword')];
      fixDice(g, [], 3);
      const ogre = pull(g, 'ogre');
      g.s.spaces[p.space].cards.push(ogre);
      p.str = -2;
      const r = drive(g, resolveCards(g, p, { blocked: false }), (d) => (d.prompt.includes('烈火报复') ? 'yes' : undefined));
      expect(r.thrown).toBeUndefined();
      expect(g.s.spaces[p.space].cards, '敌人被焚毁').not.toContain(ogre);
      expect(p.objects, '自己的物品也焚毁').toHaveLength(0);
      expect((g.s.ext.burnt as string[]) ?? []).toEqual(expect.arrayContaining(['ogre']));
    });
  });

  it('被征召的随从（conscripted_follower）：军阀征召的随从无视原文字，视作“战斗中力量 +1”', () => {
    const { g, p } = hero('warlord');
    const f = pull(g, 'p_mule');
    g.s.spaces[p.space].cards.push(f);
    const foe = { name: '测试', value: 3, psychic: false };
    const atk = () => attackBase(g, p, false, {}, foe) + hookBonus(g, p, false, foe);
    const before = atk();
    const opt = REG.hooks.flatMap((h) => h.pickupMenu?.(g, p, [f]) ?? [])[0];
    expect(opt, '拿取阶段有征召选项').toBeDefined();
    for (const h of REG.hooks) if (h.pickupAction) {
      const r = drive(g, h.pickupAction(g, p, opt.v));
      if (r.value) break;
    }
    // 征召：换成一张“被征召的随从”，原牌压在它下面
    expect(p.followers.map((x) => x.id)).toEqual(['conscripted_follower']);
    expect(p.followers[0].on?.map((x) => x.id)).toEqual(['p_mule']);
    expect(atk() - before).toBe(1);
    expect(CARD.conscripted_follower.copies).toBe(0);
  });

  describe('按卡面文字的定向断言', () => {
    it('沙暴（sandstorm）：在此格放 1 张沙漠地形牌', () => {
      const e = encounterCard('sandstorm');
      expect((e.g.s.ext.terrain as Record<string, string>)[e.space]).toBe('terrain_desert');
    });
    it('火山涌现（emerging_volcano）：放峭壁地形和 1 个火域标记', () => {
      const e = encounterCard('emerging_volcano');
      expect((e.g.s.ext.terrain as Record<string, string>)[e.space]).toBe('terrain_crags');
      expect((e.g.s.ext.fire as Record<string, number>)[e.space]).toBeGreaterThan(0);
    });
    it('复苏之雨（restoring_rains）：本区域所有角色恢复 1 条生命', () => {
      const e = encounterCard('restoring_rains', { setup: (g) => { for (const q of g.s.players) q.lives = 3; } });
      expect(e.g.s.players.every((q) => q.lives === 4)).toBe(true);
    });
    it('神殿陷入火海（temple_in_flames）：神殿放火域标记和废墟地形', () => {
      const e = encounterCard('temple_in_flames');
      const tm = e.g.s.ext.terrain as Record<string, string>;
      expect(Object.values(tm)).toContain('terrain_ruins');
    });
  });
});
