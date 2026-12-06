// 基础游戏：每张牌的单元测试（通用逐张测试 + 按卡面文字的定向断言）
import { describe, expect, it } from 'vitest';
import { packSuite } from './helpers/suite';
import { encounterCard, fixDice, pull, sayYes, choose, picks } from './helpers/cardkit';
import { craft, strength } from '../src/engine/stats';

describe('基础游戏', () => {
  packSuite('base');

  describe('按卡面文字的定向断言', () => {
    it('天使（angel）：善良获得 1 条生命、邪恶失去 1 条、中立不受影响；随后弃掉', () => {
      const good = encounterCard('angel', { setup: (g, p) => { p.align = 'good'; } });
      expect(good.p.lives).toBe(good.was.lives + 1);
      const evil = encounterCard('angel', { setup: (g, p) => { p.align = 'evil'; } });
      expect(evil.p.lives).toBe(evil.was.lives - 1);
      const neutral = encounterCard('angel');
      expect(neutral.p.lives).toBe(neutral.was.lives);
      expect(neutral.g.s.advDiscard).toContain('angel');
    });

    it('魔鬼（devil）：邪恶获得 1 条生命、善良失去 1 条', () => {
      expect(encounterCard('devil', { setup: (g, p) => { p.align = 'evil'; } }).p.lives).toBe(6);
      expect(encounterCard('devil', { setup: (g, p) => { p.align = 'good'; } }).p.lives).toBe(4);
    });

    it('梅菲斯托（mephistopheles）：邪恶获得 1 点智力，善良 / 中立被转为邪恶', () => {
      const evil = encounterCard('mephistopheles', { setup: (g, p) => { p.align = 'evil'; } });
      expect(evil.p.craft).toBe(evil.was.craft + 1);
      const good = encounterCard('mephistopheles', { setup: (g, p) => { p.align = 'good'; } });
      expect(good.p.align).toBe('evil');
    });

    it('瘟疫（pestilence）：本区域所有角色失去 1 条生命', () => {
      const e = encounterCard('pestilence');
      // 三人都在外域
      for (const q of e.g.s.players) expect(q.lives).toBe(4);
    });

    it('劫掠者（raiders）：抢走全部金币，藏到绿洲', () => {
      const e = encounterCard('raiders', { setup: (g, p) => { p.gold = 5; } });
      expect(e.p.gold).toBe(0);
      expect(e.g.s.spaces.m10.gold).toBe(5);
    });

    it('邪恶黑暗（evil_darkness）：除邪恶阵营外的角色失去一回合', () => {
      const e = encounterCard('evil_darkness', { setup: (g) => { g.s.players[1].align = 'evil'; } });
      expect(e.g.s.players[1].miss).toBe(0);
      expect(e.g.s.players[2].miss).toBe(1);
    });

    it('法术之书（book_of_spells）：按智力补满法术', () => {
      const e = encounterCard('book_of_spells', { setup: (g, p) => { p.craft = 2; } });
      // 矮人智力 3 + 2 = 5：上限 2 个法术
      expect(e.p.spells.length).toBe(2);
    });

    it('魔法漩涡（magical_vortex）：所有角色的法术都弃掉', () => {
      const e = encounterCard('magical_vortex', { setup: (g) => { g.s.players[1].spells = [pull(g, 'healing')]; } });
      expect(e.g.s.players.every((q) => q.spells.length === 0)).toBe(true);
      expect(e.g.s.spellDiscard).toContain('healing');
    });

    it('小恶魔（imp）：掷 3 传送到酒馆', () => {
      const e = encounterCard('imp', { dice: [3] });
      expect(e.p.space).toBe('o18');
    });

    it('一袋金币（bag_of_gold）/ 两袋金币（two_bags_of_gold）：拿到即获得金币，牌回弃牌堆', () => {
      const one = encounterCard('bag_of_gold');
      expect(one.p.gold).toBe(one.was.gold + 1);
      const two = encounterCard('two_bags_of_gold');
      expect(two.p.gold).toBe(two.was.gold + 2);
      expect(two.g.s.advDiscard).toContain('two_bags_of_gold');
    });

    it('治疗师（healer）：恢复至多 2 条生命', () => {
      const e = encounterCard('healer', { setup: (g, p) => { p.lives = 2; } });
      expect(e.p.lives).toBe(4);
    });

    it('女巫（witch）：按骰子结果（1 变蟾蜍、2 失去生命、3 获得力量、4 获得智力）', () => {
      expect(encounterCard('witch', { dice: [1] }).p.toad).toBeGreaterThan(0);
      expect(encounterCard('witch', { dice: [2] }).p.lives).toBe(4);
      const s3 = encounterCard('witch', { dice: [3] });
      expect(s3.p.str).toBe(s3.was.str + 1);
      const s4 = encounterCard('witch', { dice: [4] });
      expect(s4.p.craft).toBe(s4.was.craft + 1);
    });

    it('法师（mage）：善良角色获得 1 个法术，其他阵营没有', () => {
      expect(encounterCard('mage', { setup: (g, p) => { p.align = 'good'; } }).p.spells.length).toBe(1);
      expect(encounterCard('mage', { setup: (g, p) => { p.align = 'evil'; } }).p.spells.length).toBe(0);
    });

    it('仙女（fairy）：善良角色许愿（选力量）', () => {
      const e = encounterCard('fairy', { setup: (g, p) => { p.align = 'good'; }, pick: choose('许一个愿望', '力量') });
      expect(e.p.str).toBe(e.was.str + 1);
      expect(e.at).toBe('gone');
    });

    it('魔法溪流（magic_stream）：获得 1 点力量，牌上计数减 1', () => {
      const e = encounterCard('magic_stream');
      expect(e.p.str).toBe(e.was.str + 1);
      expect(e.c.n).toBe(3);
    });

    it('智慧之泉（fountain_of_wisdom）：获得 1 点智力', () => {
      const e = encounterCard('fountain_of_wisdom');
      expect(e.p.craft).toBe(e.was.craft + 1);
    });

    it('生命之池（pool_of_life）：获得 1 条生命', () => {
      const e = encounterCard('pool_of_life');
      expect(e.p.lives).toBe(e.was.lives + 1);
    });

    it('洞穴（cave）：掷 6（矮人不加）获得 3 金币；掷 4 获得 2 金币', () => {
      const six = encounterCard('cave', { dice: [6] });
      expect(six.p.gold).toBe(six.was.gold + 3);
      const four = encounterCard('cave', { dice: [4], pick: choose('洞穴', '保持') });
      expect(four.p.gold).toBe(four.was.gold + 2);
    });

    it('强盗（bandit）：付 1 金币他就不攻击；没钱就要战斗', () => {
      const paid = encounterCard('bandit', { pick: picks(sayYes, (d) => d.options.find((o) => o.label.includes('付'))?.v) });
      expect(paid.p.gold).toBe(paid.was.gold - 1);
      expect(paid.at).toBe(`space:${paid.space}`);
      const broke = encounterCard('bandit', { strong: true, setup: (g, p) => { p.gold = 0; } });
      expect(broke.at).toMatch(/^trophies/);
    });

    it('剑（sword）：战斗力量 +1；盔甲（armour）落败掷 4–6 不失去生命', () => {
      const sw = encounterCard('sword');
      expect(strength(sw.g.s, sw.p, { battle: true }) - strength(sw.g.s, sw.p)).toBe(1);
      const ar = encounterCard('armour');
      fixDice(ar.g, [4]);
      const before = ar.p.lives;
      const gen = ar.g.loseLife(ar.p, 1, '战斗', { armour: true, fight: true });
      for (let r = gen.next(); !r.done; r = gen.next(r.value.map((d) => d.options.find((o) => o.v === 'yes')?.v ?? d.options[0].v)));
      expect(ar.p.lives).toBe(before);
      expect(craft(ar.g.s, ar.p)).toBe(3);
    });
  });
});
