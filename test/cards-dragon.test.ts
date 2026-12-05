// 龙：每张牌的单元测试（通用逐张测试 + 三位龙主卡 + 回合菜单的龙扩展选项 + 定向断言）
import { describe, expect, it } from 'vitest';
import { packSuite } from './helpers/suite';
import { group } from './helpers/plan';
import { CARD, REG, drive, encounterCard, fixDice, pull, table } from './helpers/cardkit';
import { turn } from '../src/engine/turn';
import { fateValue } from '../src/engine/stats';

const PACKS = ['base', 'dragon'];
const LORDS = group('dragon.lords').map((id) => id.slice(5));

describe('龙', () => {
  packSuite('dragon');

  describe('龙主卡：在谕令王冠上与龙王对决（选力量或技巧），击败最后 1 条生命获胜；落败遭受龙怒', () => {
    for (const l of LORDS) it(`${CARD[`lord_${l}`].name}（lord_${l}）`, () => {
      const win = table(PACKS);
      const p = win.s.players[0];
      win.s.ext.dragonKing = l;
      win.s.ext.lordLives = { varthrax: 1, cadorus: 1, grilipus: 1 };
      p.space = 'crown';
      p.str = 30;
      p.fate = 0;
      const r = drive(win, REG.ending.dragon_overlay.crownTurn!(win, p), (d) => (d.prompt.includes('用力量还是技巧') ? 'str' : undefined));
      expect(r.stop?.constructor.name, '击败龙王获胜').toBe('GameOver');
      expect((r.stop as { winner: number }).winner).toBe(p.seat);
      // 打输：不出错、回合结束、失去生命
      const lose = table(PACKS);
      const q = lose.s.players[0];
      lose.s.ext.dragonKing = l;
      q.space = 'crown';
      q.fate = 0;
      fixDice(lose, [], 3);
      const r2 = drive(lose, REG.ending.dragon_overlay.crownTurn!(lose, q));
      expect(r2.thrown).toBeUndefined();
      expect(q.lives, '落败失去生命').toBeLessThan(5);
    });
  });

  it('幸运龙（luck_dragon）：回合菜单里弃掉它，命运补满（回归：选项曾被地下城扩展的同前缀选项吞掉，选了没反应）', () => {
    const g = table(PACKS);
    const p = g.s.players[0];
    p.followers = [pull(g, 'luck_dragon')];
    p.fate = 0;
    g.s.active = 0;
    let once = false;
    const r = drive(g, turn(g, p), (d) => {
      if (once || d.tag !== 'turnMenu') return undefined;
      once = true;
      return d.options.find((o) => o.v === 'dg:luck')?.v;
    });
    expect(r.thrown).toBeUndefined();
    expect(once).toBe(true);
    expect(p.followers.some((f) => f.id === 'luck_dragon')).toBe(false);
    expect(p.fate).toBe(fateValue(p));
  });

  it('林地精灵（woodland_elf）：回合菜单里传送到任意区域的树林', () => {
    const g = table(PACKS);
    const p = g.s.players[0];
    p.followers = [pull(g, 'woodland_elf')];
    g.s.active = 0;
    let once = false;
    const r = drive(g, turn(g, p), (d) => {
      if (once || d.tag !== 'turnMenu') return undefined;
      once = true;
      return d.options.find((o) => o.v === 'dg:elf')?.v;
    });
    expect(r.thrown).toBeUndefined();
    expect(g.s.log.some((l) => l.t.includes('随林地精灵穿行'))).toBe(true);
  });

  describe('按卡面文字的定向断言', () => {
    it('突袭村庄（village_raid）：从龙王牌堆抽 4 张放到村庄（事件直接弃掉）', () => {
      let n = 0;
      const e = encounterCard('village_raid', { setup: (g) => { n = g.s.decks[(g.s.ext.dragonKing as string) ?? 'varthrax']?.length ?? 0; } });
      expect(e.r.thrown).toBeUndefined();
      const king = (e.g.s.ext.dragonKing as string | undefined) ?? 'varthrax';
      // 村庄 o0 上的龙牌 + 被弃掉的事件 = 4 张
      const onVillage = e.g.s.spaces.o0.cards.filter((c) => CARD[c.id].deck === king).length;
      expect(onVillage).toBeGreaterThan(0);
      expect(n - (e.c && CARD[e.c.id].deck === king ? 1 : 0) - e.g.s.decks[king].length).toBe(4);
    });
    it('火焰风暴（fire_storm）：弃掉本区域每一格上的所有牌', () => {
      const e = encounterCard('fire_storm', { setup: (g) => { g.s.spaces.o5.cards.push(pull(g, 'ogre'), pull(g, 'p_sword')); } });
      expect(e.g.s.spaces.o5.cards).toHaveLength(0);
    });
    it('龙怒（dragon_rage）：遭受龙王的龙怒，不出错', () => {
      const e = encounterCard('dragon_rage', { setup: (g, p) => { p.objects = [pull(g, 'p_sword')]; p.followers = [pull(g, 'guide')]; } });
      expect(e.r.thrown).toBeUndefined();
      expect(e.g.s.log.some((l) => l.t.includes('龙怒'))).toBe(true);
    });
  });
});
