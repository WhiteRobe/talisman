// 龙：每张牌的单元测试（通用逐张测试 + 三位龙主卡 + 回合菜单的龙扩展选项 + 定向断言）
import { describe, expect, it } from 'vitest';
import { packSuite } from './helpers/suite';
import { CARD, REG, drive, encounterCard, fixDice, pull, table } from './helpers/cardkit';
import { turn } from '../src/engine/turn';
import { fateValue } from '../src/engine/stats';

const PACKS = ['base', 'dragon'];
const LORDS = ['varthrax', 'cadorus', 'grilipus'] as const;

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
    it('龙牌堆的敌人是龙主牌堆里的牌：遭遇不出错（抽样：每位龙主一张龙）', () => {
      for (const id of ['volcanic_dragon', 'ethereal_drake', 'spectral_dragon']) {
        const e = encounterCard(id, { strong: true });
        expect(e.r.thrown).toBeUndefined();
        expect(['varthrax', 'cadorus', 'grilipus']).toContain(CARD[id].deck);
      }
    });
  });
});
