// 血月：每张牌的单元测试（通用逐张测试 + 时间牌 / 月相事件 / 狼人 / 狼化者 + 野性饥渴 + 定向断言）
import { describe, expect, it } from 'vitest';
import { packSuite } from './helpers/suite';
import { group } from './helpers/plan';
import { CARD, CARDS, REG, census, drive, encounterCard, expectConserved, fixDice, pull, table } from './helpers/cardkit';
import { drawCards, resolveCards } from '../src/engine/encounter';
import { attackBase, hookBonus } from '../src/engine/combat';

const PACKS = ['base', 'blood_moon'];
const LUNAR = group('blood_moon.lunar').map((id) => CARD[id]);

describe('血月', () => {
  packSuite('blood_moon', { reactiveSpells: ['feral_hunger'] });

  describe('时间牌（time_card）：抽到事件时先翻面；月相事件翻到指定的一面', () => {
    it('时间牌（time_card）：白天抽到普通事件 → 夜晚；夜晚再抽到 → 白天', () => {
      const g = table(PACKS);
      const p = g.s.players[0];
      expect(!!g.s.ext.night, '开局白天').toBe(false);
      g.s.adventure.push('angel');
      expect(drive(g, drawCards(g, p, 1)).thrown).toBeUndefined();
      expect(g.s.ext.night).toBe(true);
      g.s.spaces[p.space].cards = [];
      g.s.adventure.push('devil');
      drive(g, drawCards(g, p, 1));
      expect(g.s.ext.night).toBe(false);
    });
    for (const def of LUNAR) it(`${def.name}（${def.id}）：翻到${def.text.includes('翻到夜晚') ? '夜晚' : '白天'}`, () => {
      const g = table(PACKS);
      const p = g.s.players[0];
      const toNight = def.text.includes('翻到夜晚');
      g.s.ext.night = !toNight;
      g.s.adventure.push(def.id);
      const r = drive(g, drawCards(g, p, 1));
      expect(r.thrown).toBeUndefined();
      expect(!!g.s.ext.night).toBe(toNight);
    });
  });

  it('狼人（werewolf_npc）：移动骰掷出 1 的角色回合结束后移动狼人，狼人扑到有角色的格子就查狼人表', () => {
    const g = table(PACKS);
    const [p, q] = g.s.players;
    g.s.ext.werewolf = 'o22';
    q.space = 'o20';
    p.rolledOne = true;
    // 移动狼人掷 2（到 o20 或 o0）、狼人表掷 2：失去 1 条生命，再查一次掷 6
    fixDice(g, [2, 2, 6], 6);
    q.fate = 0;
    const before = census(g.s);
    for (const h of REG.hooks) if (h.turnEnd) {
      const r = drive(g, h.turnEnd(g, p), (d) => (d.prompt.includes('狼人移动') ? 'o20' : undefined));
      expect(r.thrown).toBeUndefined();
    }
    expect(g.s.ext.werewolf).toBe('o20');
    expect(q.lives).toBe(4);
    expectConserved(before, census(g.s), 'werewolf_npc');
  });

  it('狼化者（lycanthrope）：夜晚战斗攻击点数 +2，白天没有', () => {
    const g = table(PACKS);
    const p = g.s.players[0];
    g.s.ext[`lycan${p.seat}`] = true;
    const foe = { name: '测试', value: 3, psychic: false };
    g.s.ext.night = false;
    const day = attackBase(g, p, false, {}, foe) + hookBonus(g, p, false, foe);
    g.s.ext.night = true;
    const night = attackBase(g, p, false, {}, foe) + hookBonus(g, p, false, foe);
    expect(night - day).toBe(2);
    expect(CARD.lycanthrope.deck).toBe('lycanthrope');
  });

  it('野性饥渴（feral_hunger）：别人即将与生物战斗时施放，生物攻击骰直接算 6', () => {
    const g = table(PACKS);
    const [p, q] = g.s.players;
    q.craft = 3;
    q.spells = [pull(g, 'feral_hunger')];
    p.str = 4; // 7 + 3 = 10 对 食人魔 5 - 1（白天）+ 6 = 10：平手
    p.fate = 0;
    fixDice(g, [], 3);
    const ogre = pull(g, 'ogre');
    g.s.spaces[p.space].cards.push(ogre);
    const r = drive(g, resolveCards(g, p, { blocked: false }), (d) => (d.seat === q.seat && d.prompt.includes('野性饥渴') ? 'yes' : undefined));
    expect(r.thrown).toBeUndefined();
    expect(g.s.spellDiscard).toContain('feral_hunger');
    expect(g.s.spaces[p.space].cards, '攻击骰算 6，没打赢').toContain(ogre);
  });

  describe('按卡面文字的定向断言', () => {
    it('白天每个生物攻击 -1、夜晚 +1（普通敌人：白天同点数时角色多 1 就赢）', () => {
      const day = encounterCard('ogre', { packs: PACKS, setup: (g, p) => { p.str = 3 - 1; p.fate = 0; fixDice(g, [], 3); } });
      // 矮人 3 + 2 = 5 对 食人魔 5 − 1 = 4：赢
      expect(day.at).toMatch(/^trophies/);
      const night = encounterCard('ogre', { packs: PACKS, setup: (g, p) => { g.s.ext.night = true; p.str = 3; p.fate = 0; fixDice(g, [], 3); } });
      // 6 对 5 + 1 = 6：平
      expect(night.at).toBe(`space:${night.space}`);
    });
    it('亡者不安（restless_dead）：收走所有人的战利品，从这一格起顺时针每格放 1 张', () => {
      const e = encounterCard('restless_dead', { setup: (g, p) => { p.trophies = [pull(g, 'goblin'), pull(g, 'wolf')]; } });
      // 放到自己这一格的那张会接着被遭遇（矮人打得过就又成了战利品），另一张放到下一格
      const placed = Object.values(e.g.s.spaces).flatMap((st) => st.cards).filter((c) => c.id === 'goblin' || c.id === 'wolf');
      expect(placed.length + e.p.trophies.length).toBe(2);
      expect(placed.length).toBeGreaterThanOrEqual(1);
    });
  });
});
