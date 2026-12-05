// 城市：每张牌的单元测试（通用逐张测试 + 通缉令领赏 + 阵营卡 + 按卡面文字的定向断言）
import { describe, expect, it } from 'vitest';
import { packSuite } from './helpers/suite';
import { CARD, CARDS, REG, drive, encounterCard, fixDice, pull, table } from './helpers/cardkit';
import { characterBattle } from '../src/engine/combat';

const PACKS = ['base', 'city'];
const POSTER_SUB: Record<string, string> = {
  wanted_animal: 'animal', wanted_construct: 'construct', wanted_cultist: 'cultist', wanted_dragon: 'dragon',
  wanted_elemental: 'elemental', wanted_monster: 'monster', wanted_spirit: 'spirit',
};

describe('城市', () => {
  packSuite('city');

  describe('敌人类通缉令：回合开始交出该类战利品，按点数领金币', () => {
    for (const [id, sub] of Object.entries(POSTER_SUB)) it(`${CARD[id].name}（${id}）`, () => {
      const g = table(PACKS);
      const p = g.s.players[0];
      const foe = CARDS.find((c) => ['base', 'city'].includes(c.pack) && c.type === 'enemy' && c.sub === sub && (c.str ?? c.craft))!;
      const other = CARDS.find((c) => c.pack === 'base' && c.type === 'enemy' && c.sub !== sub && c.str)!;
      p.objects = [pull(g, id)];
      p.trophies = [pull(g, foe.id), pull(g, other.id)];
      p.gold = 0;
      g.s.active = 0;
      // 回合开始菜单里有领赏的选项，选它
      const opt = REG.hooks.flatMap((h) => h.turnMenu?.(g, p) ?? []).find((o) => o.label.includes(CARD[id].name));
      expect(opt, '回合菜单里有领赏选项').toBeDefined();
      const h = REG.hooks.find((x) => x.turnAction && x.turnMenu?.(g, p).some((o) => o.v === opt!.v))!;
      const r = drive(g, h.turnAction!(g, p, opt!.v));
      expect(r.thrown).toBeUndefined();
      expect(p.gold, '领到的金币等于战利品点数').toBe((foe.str ?? foe.craft)!);
      expect(p.trophies.map((t) => t.id), '只交出这一类战利品').not.toContain(foe.id);
      expect(p.objects.some((o) => o.id === id), '通缉令用掉了').toBe(false);
    });
  });

  it('阵营类通缉令：击败该阵营的角色后可以领赏（掷骰得金币）——通缉：邪恶（wanted_evil）', () => {
    const g = table(PACKS);
    const [p, q] = g.s.players;
    p.objects = [pull(g, 'wanted_evil')];
    p.str = 10;
    p.gold = 0;
    q.align = 'evil';
    q.space = p.space;
    fixDice(g, [3, 3, 4]);
    p.fate = 0;
    const r = drive(g, characterBattle(g, p, q, false), (d) => (d.prompt.includes('通缉') ? 'yes' : undefined));
    expect(r.thrown).toBeUndefined();
    expect(p.gold).toBeGreaterThan(0);
    expect(p.objects.some((o) => o.id === 'wanted_evil')).toBe(false);
  });

  it('纯显示用的阵营卡（neutral_alignment）：不进任何牌堆', () => {
    const g = table(PACKS);
    const all = [...g.s.adventure, ...Object.values(g.s.decks).flat()];
    expect(all).not.toContain('neutral_alignment');
    expect(CARD.neutral_alignment.deck).toBe('alignment');
  });

  describe('按卡面文字的定向断言', () => {
    it('施舍（charity）：金币最多的角色给金币最少的角色 1 金币', () => {
      const e = encounterCard('charity', { setup: (g) => { g.s.players[1].gold = 6; g.s.players[2].gold = 0; } });
      expect(e.g.s.players[1].gold).toBe(5);
      expect(e.g.s.players[2].gold).toBe(1);
    });
    it('免费试饮（free_samples）：免费获得 3 张药水牌', () => {
      const e = encounterCard('free_samples');
      expect(e.p.objects.filter((o) => CARD[o.id].deck === 'potion').length).toBe(3);
    });
    it('迷路（lost）：失去一回合', () => {
      expect(encounterCard('lost').p.miss).toBe(1);
    });
    it('城市巡逻队（city_patrol）：弃掉本区域所有正面朝上的牌', () => {
      const e = encounterCard('city_patrol', { setup: (g, p) => { g.s.spaces[p.space === 'c1' ? 'c2' : 'c1'].cards.push(pull(g, 'city_rat')); } });
      const left = Object.entries(e.g.s.spaces).filter(([id]) => id.startsWith('c') && /^c\d+$/.test(id)).flatMap(([, st]) => st.cards).filter((c) => CARD[c.id].deck === 'city');
      expect(left).toHaveLength(0);
    });
  });
});
