// 生魂替身（林地随从 fetch，W22）：被要求失去生命 / 命运 / 力量 / 智力，或弃掉物品 / 随从 / 法术时，可以弃掉替身忽略这次效果。
// 每一类挑一个代表点；另测自愿花费不触发、没有替身时不多出任何询问、同一效果只问一次、AI 按损失大小决定。
import { describe, expect, it } from 'vitest';
import { REG, drive, fixDice, packsFor, pull, table } from './helpers/cardkit';
import type { Game } from '../src/engine/game';
import type { Decision, Player } from '../src/engine/types';
import { aiChoose } from '../src/ai';
import { nullifyEffect, randomEffect } from '../src/engine/spells';
import { sellObjects } from '../src/engine/turn';

const isFetch = (d: Decision) => d.resp?.src === 'fetch';
const fetchAsks = (asked: Decision[]) => asked.filter(isFetch);
/** 替身的询问答 yes / no，其余交给 AI */
const fetchYes = (d: Decision) => (isFetch(d) ? 'yes' : undefined);
const fetchNo = (d: Decision) => (isFetch(d) ? 'no' : undefined);

function withFetch(g: Game, p: Player) {
  p.followers.push(pull(g, 'fetch'));
}
const hasFetch = (p: Player) => p.followers.some((f) => f.id === 'fetch');
/** 期间 g.rand 恒取第一个（table 复用同一个 Game，用完要还原） */
function pickFirst<T>(g: Game, f: () => T): T {
  g.rand = () => 0;
  try {
    return f();
  } finally {
    delete (g as { rand?: unknown }).rand;
  }
}

describe('生魂替身', () => {
  describe('生命', () => {
    it('一次失去 3 条生命：弃替身全部免掉，只问一次', () => {
      const g = table(packsFor('woodland'));
      const p = g.s.players[0];
      withFetch(g, p);
      const r = drive(g, g.loseLife(p, 3, '测试'), fetchYes);
      expect(r.thrown).toBeUndefined();
      expect(fetchAsks(r.asked)).toHaveLength(1);
      expect(fetchAsks(r.asked)[0].prompt).toBe('弃掉【生魂替身】，免掉这次失去 3 条生命？');
      expect(p.lives).toBe(5);
      expect(hasFetch(p)).toBe(false);
    });

    it('不用替身就照常失去', () => {
      const g = table(packsFor('woodland'));
      const p = g.s.players[0];
      withFetch(g, p);
      const r = drive(g, g.loseLife(p, 2, '测试'), fetchNo);
      expect(fetchAsks(r.asked)).toHaveLength(1);
      expect(p.lives).toBe(3);
      expect(hasFetch(p)).toBe(true);
    });
  });

  describe('命运', () => {
    it('妖精环掷出 1（失去全部命运）：弃替身免掉', () => {
      const g = table(packsFor('woodland'));
      const p = g.s.players[0];
      p.fate = 3;
      withFetch(g, p);
      // AI 会花命运重掷，重掷也是 1
      fixDice(g, [1, 1]);
      const r = drive(g, REG.space.faerie_ring(g, p, 'faerie_ring'), fetchYes);
      expect(r.thrown).toBeUndefined();
      expect(fetchAsks(r.asked)).toHaveLength(1);
      expect(fetchAsks(r.asked)[0].prompt).toContain('失去全部命运');
      expect(p.fate).toBeGreaterThanOrEqual(3);
      expect(hasFetch(p)).toBe(false);
    });
  });

  describe('力量', () => {
    it('随机术掷出 2（失去所有获得的力量）：弃替身免掉', () => {
      const g = table(packsFor('woodland'));
      const p = g.s.players[0];
      p.str = 2;
      withFetch(g, p);
      fixDice(g, [2]);
      const r = drive(g, randomEffect(g, p), fetchYes);
      expect(r.thrown).toBeUndefined();
      expect(fetchAsks(r.asked)).toHaveLength(1);
      expect(p.str).toBe(2);
      expect(hasFetch(p)).toBe(false);
    });

    it('没有获得的力量可失去时不问', () => {
      const g = table(packsFor('woodland'));
      const p = g.s.players[0];
      p.str = 0;
      withFetch(g, p);
      fixDice(g, [2]);
      const r = drive(g, randomEffect(g, p), fetchYes);
      expect(fetchAsks(r.asked)).toHaveLength(0);
      expect(hasFetch(p)).toBe(true);
    });
  });

  describe('智力', () => {
    it('奸邪维齐尔（善良角色失去 1 点智力）：弃替身免掉', () => {
      const g = table(packsFor('firelands'));
      const p = g.s.players[0];
      p.align = 'good';
      p.craft = 1;
      withFetch(g, p);
      const r = drive(g, REG.stranger.nefarious_vizier(g, p, pull(g, 'nefarious_vizier')), fetchYes);
      expect(r.thrown).toBeUndefined();
      expect(fetchAsks(r.asked)).toHaveLength(1);
      expect(fetchAsks(r.asked)[0].prompt).toBe('弃掉【生魂替身】，免掉这次失去 1 点智力？');
      expect(p.craft).toBe(1);
    });
  });

  describe('物品', () => {
    it('粉碎术（别人对你施放，粉碎 1 件物品）：弃替身免掉', () => {
      const g = table(packsFor('reaper'));
      const [caster, t] = g.s.players;
      const sword = pull(g, 'p_sword');
      t.objects = [sword];
      withFetch(g, t);
      const r = drive(g, REG.spell.shatter.castOn!(g, caster, t, pull(g, 'shatter')), fetchYes);
      expect(r.thrown).toBeUndefined();
      expect(fetchAsks(r.asked)).toHaveLength(1);
      expect(fetchAsks(r.asked)[0].seat).toBe(t.seat);
      expect(t.objects).toContain(sword);
      expect(hasFetch(t)).toBe(false);
    });
  });

  describe('随从', () => {
    it('偷马贼（牵走全部坐骑）：弃替身免掉', () => {
      const g = table(packsFor('reaper'));
      const p = g.s.players[0];
      const mule = pull(g, 'mule');
      p.followers = [mule];
      withFetch(g, p);
      const r = drive(g, REG.event.horse_thief(g, p, pull(g, 'horse_thief'), false), fetchYes);
      expect(r.thrown).toBeUndefined();
      expect(fetchAsks(r.asked)).toHaveLength(1);
      expect(p.followers).toContain(mule);
      expect(hasFetch(p)).toBe(false);
    });

    it('没有坐骑时不问', () => {
      const g = table(packsFor('reaper'));
      const p = g.s.players[0];
      p.followers = [];
      withFetch(g, p);
      const r = drive(g, REG.event.horse_thief(g, p, pull(g, 'horse_thief'), false), fetchYes);
      expect(fetchAsks(r.asked)).toHaveLength(0);
      expect(hasFetch(p)).toBe(true);
    });
  });

  describe('法术', () => {
    it('无效化（弃掉全部法术）：弃替身免掉', () => {
      const g = table(packsFor('woodland'));
      const p = g.s.players[0];
      p.spells = [pull(g, 'healing'), pull(g, 'nullify')];
      withFetch(g, p);
      const r = drive(g, nullifyEffect(g, p), fetchYes);
      expect(r.thrown).toBeUndefined();
      expect(fetchAsks(r.asked)).toHaveLength(1);
      expect(p.spells).toHaveLength(2);
    });
  });

  describe('同一效果只问一次', () => {
    it('坠石（砸死随从并失去 1 条生命）：拒绝后失去生命时不再问', () => {
      const g = table(packsFor('deep_realms'));
      const p = g.s.players[0];
      const mule = pull(g, 'mule');
      p.followers = [mule];
      withFetch(g, p);
      // 随机挑中的是骡子还是替身由 rand 决定：只留骡子和替身，骡子在前
      const r = pickFirst(g, () => drive(g, REG.event.falling_slab(g, p, pull(g, 'falling_slab'), false), fetchNo));
      expect(r.thrown).toBeUndefined();
      expect(fetchAsks(r.asked)).toHaveLength(1);
      expect(p.followers).not.toContain(mule);
      expect(p.lives).toBe(4);
      expect(hasFetch(p)).toBe(true);
    });

    it('坠石：接受就连生命一起免掉', () => {
      const g = table(packsFor('deep_realms'));
      const p = g.s.players[0];
      const mule = pull(g, 'mule');
      p.followers = [mule];
      withFetch(g, p);
      const r = pickFirst(g, () => drive(g, REG.event.falling_slab(g, p, pull(g, 'falling_slab'), false), fetchYes));
      expect(fetchAsks(r.asked)).toHaveLength(1);
      expect(p.followers).toContain(mule);
      expect(p.lives).toBe(5);
    });
  });

  describe('自愿花费不触发', () => {
    it('炼金师卖掉物品不问替身', () => {
      const g = table(packsFor('woodland'));
      const p = g.s.players[0];
      p.objects = [pull(g, 'p_sword'), pull(g, 'p_axe')];
      withFetch(g, p);
      const r = drive(g, sellObjects(g, p, '炼金师', true), (d) => (d.options.some((o) => o.v === String(p.objects[0]?.uid)) ? String(p.objects[0].uid) : 'done'));
      expect(r.thrown).toBeUndefined();
      expect(fetchAsks(r.asked)).toHaveLength(0);
      expect(hasFetch(p)).toBe(true);
    });

    it('花命运重掷不问替身', () => {
      const g = table(packsFor('woodland'));
      const p = g.s.players[0];
      p.fate = 2;
      withFetch(g, p);
      fixDice(g, [1, 6]);
      const r = drive(g, g.roll(p, 1, '测试', { rate: (x) => x[0] / 6 }), (d) => (d.tag === 'reroll' ? '0' : undefined));
      expect(r.value).toEqual([6]);
      expect(p.fate).toBe(1);
      expect(fetchAsks(r.asked)).toHaveLength(0);
    });
  });

  describe('没有替身时行为不变', () => {
    it('同样的效果不多出任何询问，也不多动随机数', () => {
      const run = (fetch: boolean) => {
        const g = table(packsFor('reaper'));
        const p = g.s.players[0];
        p.followers = [pull(g, 'mule')];
        p.str = 2;
        p.spells = [pull(g, 'healing')];
        if (fetch) withFetch(g, p);
        const asked: Decision[] = [];
        asked.push(...drive(g, REG.event.horse_thief(g, p, pull(g, 'horse_thief'), false), fetchNo).asked);
        fixDice(g, [2]);
        asked.push(...drive(g, randomEffect(g, p), fetchNo).asked);
        asked.push(...drive(g, nullifyEffect(g, p), fetchNo).asked);
        asked.push(...drive(g, g.loseLife(p, 1, '测试'), fetchNo).asked);
        return { asked, rng: g.s.rngCount, p };
      };
      const without = run(false);
      const withIt = run(true);
      expect(without.asked).toHaveLength(0);
      expect(withIt.asked.filter(isFetch)).toHaveLength(4);
      expect(withIt.asked.filter((d) => !isFetch(d))).toHaveLength(0);
      expect(withIt.rng).toBe(without.rng);
      // 都拒绝时结果一样
      expect(withIt.p.str).toBe(without.p.str);
      expect(withIt.p.spells.length).toBe(without.p.spells.length);
      expect(withIt.p.lives).toBe(without.p.lives);
    });
  });

  describe('AI', () => {
    it('损失大（力量）时弃替身，只丢 1 个法术时不弃', () => {
      const g = table(packsFor('woodland'));
      const p = g.s.players[0];
      p.str = 2;
      p.spells = [pull(g, 'healing')];
      withFetch(g, p);
      const ai = (d: Decision) => (isFetch(d) ? aiChoose(g, d) : undefined);
      const r1 = drive(g, nullifyEffect(g, p), ai);
      expect(r1.answers[0]).toBe('no');
      expect(p.spells).toHaveLength(0);
      fixDice(g, [2]);
      const r2 = drive(g, randomEffect(g, p), ai);
      expect(r2.answers[0]).toBe('yes');
      expect(p.str).toBe(2);
      expect(hasFetch(p)).toBe(false);
    });
  });
});
