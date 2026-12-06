// 圣池：每张牌的单元测试（通用逐张测试 + 24 张任务奖励 + 厄运术 / 虔敬术 / 停滞术 + 定向断言）
import { describe, expect, it } from 'vitest';
import { packSuite } from './helpers/suite';
import { group } from './helpers/plan';
import { CARD, CARDS, census, drive, encounterCard, expectConserved, expectSane, pull, table } from './helpers/cardkit';
import { preferCard, useItemCard } from './helpers/spellkit';
import { acceptQuest, drawCards, questCheck } from '../src/engine/encounter';
import { pray } from '../src/engine/encounter';
import { craft, fateValue, lifeValue, strength } from '../src/engine/stats';
import type { Game } from '../src/engine/game';

const PACKS = ['base', 'sacred_pool'];
const REWARDS = group('sacred_pool.rewards').map((id) => CARD[id]);
const KEEP = (id: string) => CARD[id].text.startsWith('保留此牌');

/** 完成一个“交出 2 金币”的任务，选“抽任务奖励”，牌堆顶是 id */
function earnReward(id: string, setup?: (g: Game) => void) {
  const g = table(PACKS, { variants: ['rewards', 'quests'] });
  const p = g.s.players[0];
  p.craft = 1;
  const deck = g.s.decks.reward!;
  deck.splice(deck.indexOf(id), 1);
  deck.push(id);
  setup?.(g);
  drive(g, acceptQuest(g, p, 'q_gold2'));
  p.gold = 2;
  const before = census(g.s);
  const was = { gold: p.gold, lives: p.lives, fate: p.fate, spells: p.spells.length };
  const r = drive(g, questCheck(g, p), (d) => (d.prompt.includes('拿护符，还是抽') ? 'no' : undefined));
  return { g, p, r, before, after: census(g.s), was };
}

describe('圣池', () => {
  packSuite('sacred_pool', { reactiveSpells: ['misfortune', 'reverence', 'stasis'] });

  describe('任务奖励：完成任务时抽到，保留型放进奖励区、立即型当场结算后弃掉', () => {
    for (const def of REWARDS) it(`${def.name}（${def.id}）`, () => {
      const e = earnReward(def.id);
      if (e.r.thrown) throw e.r.thrown;
      expect(e.r.stop?.constructor.name, '完成任务后回合结束').toBe('EndTurn');
      expectConserved(e.before, e.after, def.id);
      expectSane(e.g, def.id);
      if (KEEP(def.id)) expect(e.p.rewards, '保留型留在奖励区').toContain(def.id);
      else expect(e.p.rewards ?? [], '立即型不留').not.toContain(def.id);
      // 保留型：拿着它过一个回合、打一场、失去生命……
      if (KEEP(def.id)) {
        const u = useItemCard(def.id, { packs: PACKS, variants: ['rewards'], grant: (g, p, c) => { (p.rewards ??= []).push(c.id); } });
        if (u.thrown) throw u.thrown;
        expectConserved(u.before, u.after, `${def.id} 使用`);
      }
    });

    it('巨额财富（qr_vast_wealth）：获得 3 金币', () => {
      const e = earnReward('qr_vast_wealth');
      // 交出 2 金币后剩 0，再得 3
      expect(e.p.gold).toBe(3);
    });
    it('成年礼（qr_rite_of_passage）：获得 1 条生命、1 点命运、1 金币和 1 个法术', () => {
      const e = earnReward('qr_rite_of_passage');
      expect(e.p.lives).toBe(e.was.lives + 1);
      expect(e.p.fate).toBe(e.was.fate + 1);
      expect(e.p.gold).toBe(1);
      expect(e.p.spells.length).toBe(e.was.spells + 1);
    });
    it('巨人之力 / 智慧颂歌 / 铁肤咒 / 好运结：力量值、智力值、生命值、命运值各 +1', () => {
      const g = table(PACKS);
      const p = g.s.players[0];
      const was = { s: strength(g.s, p), c: craft(g.s, p), l: lifeValue(p), f: fateValue(p) };
      p.rewards = ['qr_might_of_giants', 'qr_chant_of_wisdom', 'qr_ironskin_charm', 'qr_good_luck_knot'];
      expect(strength(g.s, p)).toBe(was.s + 1);
      expect(craft(g.s, p)).toBe(was.c + 1);
      expect(lifeValue(p)).toBe(was.l + 1);
      expect(fateValue(p)).toBe(was.f + 1);
    });
  });

  it('纯显示用的阵营卡（neutral_alignment_s）：不进任何牌堆', () => {
    const g = table(PACKS);
    expect([...g.s.adventure, ...Object.values(g.s.decks).flat()]).not.toContain('neutral_alignment_s');
  });

  describe('通用时机放不出去的法术', () => {
    it('厄运术（misfortune）：别人即将掷骰时施放，那颗骰直接变成 1', () => {
      const g = table(PACKS);
      const [p, q] = g.s.players;
      q.craft = 3;
      q.spells = [pull(g, 'misfortune')];
      const r = drive(g, g.roll(p, 1, '测试'), preferCard(CARD.misfortune.name, q.seat));
      expect(r.thrown).toBeUndefined();
      expect(r.value).toEqual([1]);
      expect(g.s.spellDiscard).toContain('misfortune');
    });

    it('虔敬术（reverence）：自己即将祈祷时施放，直接选结果', () => {
      const g = table(PACKS);
      const p = g.s.players[0];
      p.craft = 3;
      p.castMax = 1;
      p.align = 'good';
      p.space = 'o6';
      p.spells = [pull(g, 'reverence')];
      const r = drive(g, pray(g, p, 'chapel'), (d) => preferCard(CARD.reverence.name, 0)(d) ?? (d.prompt.includes('祈祷结果选几') ? '6' : undefined));
      expect(r.thrown).toBeUndefined();
      expect(g.s.spellDiscard).toContain('reverence');
      expect(g.s.log.some((l) => l.t.includes('直接选了祈祷结果 6'))).toBe(true);
    });

    it('停滞术（stasis）：别人抽到冒险牌后施放，截下一张，他补抽', () => {
      const g = table(PACKS);
      const [p, q] = g.s.players;
      q.craft = 3;
      q.spells = [pull(g, 'stasis')];
      g.s.adventure.push('bag_of_gold', 'ogre');
      const r = drive(g, drawCards(g, p, 1), (d) => (d.seat === q.seat ? d.options.find((o) => o.label.includes('食人魔'))?.v : undefined));
      expect(r.thrown).toBeUndefined();
      expect(g.s.ext[`stasis${q.seat}`]).toEqual(['ogre']);
      expect(g.s.spaces[p.space].cards.map((c) => c.id)).toEqual(['bag_of_gold']);
    });
  });

  describe('按卡面文字的定向断言', () => {
    it('慈悲天使（angel_of_mercy）：生命恢复至生命值', () => {
      expect(encounterCard('angel_of_mercy', { setup: (g, p) => { p.lives = 2; } }).p.lives).toBe(5);
    });
    it('正义化身（avatar_of_justice）：中立获得 1 点力量，善良 / 邪恶转为中立', () => {
      const n = encounterCard('avatar_of_justice');
      expect(n.p.str).toBe(n.was.str + 1);
      expect(encounterCard('avatar_of_justice', { setup: (g, p) => { p.align = 'evil'; } }).p.align).toBe('neutral');
    });
    it('堕落天使（fallen_angel）：弃掉全部命运；没有命运改为失去 2 条生命', () => {
      expect(encounterCard('fallen_angel', { setup: (g, p) => { p.fate = 3; } }).p.fate).toBe(0);
      expect(encounterCard('fallen_angel', { setup: (g, p) => { p.fate = 0; } }).p.lives).toBe(3);
    });
    it('昼夜平分（equinox）：除中立外的角色失去一回合；荣耀圣歌（glorious_hymn）：除善良外的角色失去一回合', () => {
      const e = encounterCard('equinox', { setup: (g) => { g.s.players[1].align = 'good'; } });
      expect(e.p.miss).toBe(0);
      expect(e.g.s.players[1].miss).toBe(1);
      const h = encounterCard('glorious_hymn', { setup: (g) => { g.s.players[1].align = 'good'; } });
      expect(h.p.miss).toBe(1);
      expect(h.g.s.players[1].miss).toBe(0);
    });
    it('财富传闻（rumour_of_riches_pool）：翻开时掷骰，在此牌上放等量金币', () => {
      const e = encounterCard('rumour_of_riches_pool', { dice: [4] });
      // 引擎把这张牌上的金币记在扩展状态里（按区域）
      expect((e.g.s.ext.rumourPools as { region: string; gold: number }[]).at(-1)).toEqual({ region: 'outer', gold: 4 });
    });
  });
});
