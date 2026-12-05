// 林地：每张牌的单元测试（通用逐张测试 + 20 张路途（旅途 / 天命两面）+ 14 张天命 + 断线术 / 铸命术 + 定向断言）
import { describe, expect, it } from 'vitest';
import { packSuite } from './helpers/suite';
import { group } from './helpers/plan';
import { CARD, CARDS, REG, census, drive, encounterCard, expectConserved, expectSane, fixDice, pull, table } from './helpers/cardkit';
import { castSpellCard, useItemCard } from './helpers/spellkit';
import { MEETING_WITH_DESTINY } from '../src/data';
import { craft, fateValue, lifeValue, strength } from '../src/engine/stats';
import { resolveCards } from '../src/engine/encounter';
import { attackBase, hookBonus } from '../src/engine/combat';

const PACKS = ['base', 'woodland'];
const PATHS = group('woodland.paths').map((id) => CARD[id]);
const DESTINIES = group('woodland.destinies').map((id) => CARD[id]);

describe('林地', () => {
  packSuite('woodland', { reactiveSpells: ['cut_the_thread', 'forge_destiny'] });

  describe('路途牌：走在路上（旅途）时不出错，到天命之约结算天命一面', () => {
    for (const def of PATHS) it(`${def.name}（${def.id}）`, () => {
      // 旅途：拿着这张路途过一个回合、打一场、失去生命……
      const e = useItemCard(def.id, { packs: PACKS, grant: (g, p, c) => { p.path = c.id; } });
      if (e.thrown) throw e.thrown;
      expectConserved(e.before, e.after, `${def.id} 旅途`);
      // 天命：站在天命之约上结算
      const g = table(PACKS);
      const p = g.s.players[0];
      p.path = pull(g, def.id).id;
      p.space = MEETING_WITH_DESTINY;
      p.gold = 6;
      p.trophies = [pull(g, 'goblin'), pull(g, 'wolf'), pull(g, 'bear')];
      p.objects = [pull(g, 'p_sword')];
      g.s.players[1].gold = 3;
      const before = census(g.s);
      const r = drive(g, REG.space.meeting_with_destiny(g, p, 'meeting_with_destiny'));
      if (r.thrown) throw r.thrown;
      expect(p.path, '天命之约结算后路途结束').toBeUndefined();
      expectConserved(before, census(g.s), `${def.id} 天命`);
      expectSane(g, def.id);
    });
  });

  describe('天命牌：拿着它过一个回合、打一场、失去生命都不出错', () => {
    for (const def of DESTINIES) it(`${def.name}（${def.id}）`, () => {
      const e = useItemCard(def.id, { packs: PACKS, grant: (g, p, c) => { (p.destinies ??= []).push(c.id); } });
      if (e.thrown) throw e.thrown;
      expectConserved(e.before, e.after, def.id);
      expect(e.p.destinies ?? [], '天命还在').toContain(def.id);
    });
  });

  describe('路途 / 天命上的固定加成', () => {
    for (const def of [...PATHS, ...DESTINIES].filter((c) => c.mods)) it(`${def.name}（${def.id}）`, () => {
      const g = table(PACKS);
      const p = g.s.players[0];
      const was = { s: strength(g.s, p), c: craft(g.s, p) };
      if (def.deck === 'path') p.path = def.id;
      else p.destinies = [def.id];
      expect(strength(g.s, p) - was.s).toBe(def.mods!.str ?? 0);
      expect(craft(g.s, p) - was.c).toBe(def.mods!.craft ?? 0);
    });

    it('不朽者（the_immortal）：生命值、命运值各 +1', () => {
      const g = table(PACKS);
      const p = g.s.players[0];
      const was = { l: lifeValue(p), f: fateValue(p) };
      p.destinies = ['the_immortal'];
      expect(lifeValue(p)).toBe(was.l + 1);
      expect(fateValue(p)).toBe(was.f + 1);
    });
  });

  describe('通用时机放不出去的法术', () => {
    it('铸命术（forge_destiny）：光明面角色回合开始花 2 点光明命运，抽 1 张天命', () => {
      const e = castSpellCard('forge_destiny', { setup: (g, p) => { p.fate = 3; p.dark = 0; } });
      if (e.thrown) throw e.thrown;
      expect(e.how).toBe('start');
      expect(e.p.destinies).toHaveLength(1);
      expect(e.p.fate).toBe(1);
    });

    it('断线术（cut_the_thread）：别人花命运重掷时施放，取消这点命运的效果（光明面：自己恢复全部命运）', () => {
      const g = table(PACKS);
      const [a, p] = g.s.players;
      // p（1 号座位）光明面，拿着断线术；a 在打龙时花命运重掷
      p.craft = 3;
      p.fate = 2;
      p.dark = 0;
      p.spells = [pull(g, 'cut_the_thread')];
      a.fate = 1;
      a.dark = 0;
      fixDice(g, [], 3);
      g.s.spaces[a.space].cards.push(pull(g, 'dragon'));
      const r = drive(g, resolveCards(g, a, { blocked: false }), (d) => (d.seat === a.seat && d.tag === 'yesno' && d.prompt.includes('重掷') ? 'yes' : d.seat === p.seat && d.prompt.includes('断线术') ? 'yes' : undefined));
      expect(r.thrown).toBeUndefined();
      expect(a.fate).toBe(0);
      expect(p.fate).toBe(fateValue(p));
      expect(g.s.spellDiscard).toContain('cut_the_thread');
    });
  });

  describe('按卡面文字的定向断言', () => {
    it('林地牌里的妖精道（faerie_trod）：抽到即结算，不出错、牌离开格子', () => {
      const e = encounterCard('faerie_trod');
      expect(e.r.thrown).toBeUndefined();
      expect(e.at).toBe('gone');
    });
    it('天命之剑（sword_of_destiny）：没有天命牌不能持有；有天命时攻击点数 +3', () => {
      const no = encounterCard('sword_of_destiny');
      expect(no.p.objects).toHaveLength(0);
      const yes = encounterCard('sword_of_destiny', { setup: (g, p) => { p.destinies = ['the_blessed']; } });
      expect(yes.p.objects.map((o) => o.id)).toEqual(['sword_of_destiny']);
      const foe = { name: '测试', value: 3, psychic: false };
      const withSword = attackBase(yes.g, yes.p, false, {}, foe) + hookBonus(yes.g, yes.p, false, foe);
      yes.p.objects = [];
      expect(withSword - attackBase(yes.g, yes.p, false, {}, foe) - hookBonus(yes.g, yes.p, false, foe)).toBe(3);
    });
  });
});
