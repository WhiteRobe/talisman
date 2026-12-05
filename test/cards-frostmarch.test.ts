// 冰霜之地：每张牌的单元测试（通用逐张测试 + 24 张术士任务卡 + 九头蛇咒 + 按卡面文字的定向断言）
import { describe, expect, it } from 'vitest';
import { packSuite } from './helpers/suite';
import { group } from './helpers/plan';
import { drive, encounterCard, pull, table, CARD } from './helpers/cardkit';
import { preferCard } from './helpers/spellkit';
import { questRun } from './helpers/questkit';
import { immobilityWindow } from '../src/engine/spells';
import type { Game } from '../src/engine/game';
import type { Player, Quest } from '../src/engine/types';

const PACKS = ['base', 'frostmarch'];

/** 各任务卡怎样凑齐条件，以及完成后要核对的东西 */
const QUESTS: [string, string, (g: Game, p: Player, q: Quest) => void, ((g: Game, p: Player) => void)?][] = [
  ['q_fm_sentinel', '击败哨兵', (g, p, q) => { q.visited = ['sentinel']; }],
  ['q_fm_trophy7', '交出 1 张 7 点战利品', (g, p) => { p.trophies = [pull(g, 'dragon'), pull(g, 'goblin')]; }, (g, p) => expect(p.trophies.map((t) => t.id)).toEqual(['goblin'])],
  ['q_fm_armour', '交出 1 件盔甲', (g, p) => { p.objects = [pull(g, 'p_helmet')]; }, (g) => expect(g.s.purchase.p_helmet).toBe(4)],
  ['q_fm_weapon', '交出 1 件武器', (g, p) => { p.objects = [pull(g, 'p_sword')]; }],
  ['q_fm_followers2', '交出 2 名随从', (g, p) => { p.followers = [pull(g, 'guide'), pull(g, 'p_mule')]; }, (g, p) => expect(p.followers).toHaveLength(0)],
  ['q_fm_objects2', '交出 2 件物品', (g, p) => { p.objects = [pull(g, 'p_sword'), pull(g, 'p_water_bottle')]; }],
  ['q_fm_gain_craft', '获得 1 点技巧', (g, p) => { p.craft += 1; }],
  ['q_fm_gain_str', '获得 1 点力量', (g, p) => { p.str += 1; }],
  ['q_fm_give_gold', '给另一名角色 1 金币', (g, p, q) => { q.visited = ['gave_gold']; }],
  ['q_fm_animal', '杀死 1 只动物', (g, p, q) => { q.killed = ['animal']; }],
  ['q_fm_dragon', '杀死 1 条龙', (g, p, q) => { q.killed = ['dragon']; }],
  ['q_fm_monster', '杀死 1 个怪物', (g, p, q) => { q.killed = ['monster']; }],
  ['q_fm_spirit', '杀死 1 个灵体', (g, p, q) => { q.killed = ['spirit']; }],
  ['q_fm_lose_craft', '失去 1 点技巧（不能低于起始技巧）', (g, p) => { p.craft = 1; }, (g, p) => expect(p.craft).toBe(0)],
  ['q_fm_life', '失去 1 条生命（至少有 2 条时）', (g, p) => { p.lives = 3; }, (g, p) => expect(p.lives).toBe(2)],
  ['q_fm_lose_str', '失去 1 点力量', (g, p) => { p.str = 2; }, (g, p) => expect(p.str).toBe(1)],
  ['q_fm_temple', '在神殿祈祷', (g, p, q) => { q.visited = ['temple']; }],
  ['q_fm_alchemist', '拜访炼金术士', (g, p, q) => { q.visited = ['alchemist']; }],
  ['q_fm_enchantress', '拜访女魔法师', (g, p, q) => { q.visited = ['enchantress']; }],
  ['q_fm_black_knight', '拜访黑骑士', (g, p, q) => { q.visited = ['black_knight']; }],
  ['q_fm_mystic', '拜访神秘人', (g, p, q) => { q.visited = ['mystic']; }],
  ['q_fm_tavern', '拜访酒馆', (g, p, q) => { q.visited = ['tavern']; }],
];

describe('冰霜之地', () => {
  packSuite('frostmarch', { reactiveSpells: ['hydra_spell'] });

  describe('术士任务卡：接下 → 凑齐条件 → 完成并拿到护符', () => {
    it('24 张任务卡都有用例', () => expect([...QUESTS.map((q) => q[0]), 'q_fm_skip2', 'q_fm_roll'].sort()).toEqual([...group('frostmarch.quests')].sort()));
    for (const [id, name, prime, check] of QUESTS) it(`${name}（${id}）`, () => {
      // 失去技巧 / 力量 / 生命类：接下时条件不满足（没有获得过的技巧 / 力量，只剩 1 条命）
      const r = questRun(id, prime, { packs: PACKS, pre: (g, p) => { if (id === 'q_fm_life') p.lives = 1; } });
      check?.(r.g, r.p);
    });

    it('失去接下来 2 个回合（q_fm_skip2）：接下就完成，要跳过 2 回合', () => {
      const r = questRun('q_fm_skip2', () => {}, { packs: PACKS, instant: true });
      expect(r.p.miss).toBe(2);
    });

    it('掷骰决定任务（q_fm_roll）：掷 5 变成“交出 3 金币”', () => {
      const r = questRun('q_fm_roll', (g2, p2) => { p2.gold = 3; }, { packs: PACKS, dice: [5] });
      expect(r.p.gold).toBe(0);
    });
  });

  describe('通用时机放不出去的法术', () => {
    it('九头蛇咒（hydra_spell）：别人的定身术作用到某人身上后，让它也作用到其他角色', () => {
      const g = table(PACKS);
      const [p, q, h] = g.s.players;
      p.castMax = 0;
      q.craft = 3;
      q.spells = [pull(g, 'immobility')];
      h.craft = 3;
      h.spells = [pull(g, 'hydra_spell')];
      g.s.active = p.seat;
      const r = drive(g, immobilityWindow(g, p), (d) => {
        if (d.seat === q.seat) return preferCard(CARD.immobility.name)(d);
        if (d.seat === h.seat && d.prompt.includes('九头蛇咒') && d.tag === 'spell') return 'yes';
        if (d.seat === h.seat && d.tag === 'target') return d.options.find((o) => o.v === String(q.seat))?.v ?? 'done';
        return undefined;
      });
      expect(r.thrown).toBeUndefined();
      expect(r.value).toBe(true);
      // 定身术复制到施法者 q 身上：失去下一回合
      expect(q.miss).toBe(1);
      expect(g.s.spellDiscard).toContain('hydra_spell');
    });
  });

  describe('按卡面文字的定向断言', () => {
    it('命运既定（fate_bound）：所有角色弃掉全部命运', () => {
      const e = encounterCard('fate_bound', { setup: (g) => { for (const q of g.s.players) q.fate = 3; } });
      expect(e.g.s.players.every((q) => q.fate === 0)).toBe(true);
    });
    it('诸神黄昏（ragnarok）：弃掉所有正面朝上的敌人、地点和陌生人', () => {
      const e = encounterCard('ragnarok', { setup: (g) => { g.s.spaces.o5.cards.push(pull(g, 'ogre'), pull(g, 'healer'), pull(g, 'p_sword')); } });
      expect(e.g.s.spaces.o5.cards.map((c) => c.id)).toEqual(['p_sword']);
    });
    it('雪堆（snowdrifts）：掷骰高于技巧，失去 1 条生命和下一回合', () => {
      const e = encounterCard('snowdrifts', { dice: [6, 6, 6] });
      expect(e.p.lives).toBe(4);
      expect(e.p.miss).toBe(1);
    });
    it('尤弥尔之光（ymirs_glow）：每名角色按技巧补满法术', () => {
      const e = encounterCard('ymirs_glow');
      expect(e.g.s.players.every((q) => q.spells.length === 1)).toBe(true);
    });
  });
});
