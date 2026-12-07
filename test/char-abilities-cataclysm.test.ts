// 大灾变 5 名角色：逐条能力的行为测试（（id#下标）对应 abilities 条目）
import { describe, expect, it } from 'vitest';
import { REG, answer, asked, drive, fixDice, hero, meet, menuDo, ok, opt, picks, pull, resp } from './helpers/abilitykit';
import type { Game } from '../src/engine/game';
import type { Player } from '../src/engine/types';
import { capacity, craft, lifeValue, spellImmune, spellLimit, strength } from '../src/engine/stats';
import { characterBattle } from '../src/engine/combat';
import { resolveCards } from '../src/engine/encounter';

/** 角色停在当前格（自己的回合）：大灾变的“停下时”钩子（威吓、奥术后裔偷法术） */
function land(g: Game, p: Player, pick?: Parameters<typeof drive>[2]) {
  g.s.active = p.seat;
  for (const h of REG.hooks) if (h.landOverride) ok(drive(g, h.landOverride(g, p), pick));
}

describe('奥术后裔', () => {
  it('开局 2 个法术（arcane_scion#0）', () => {
    expect(hero('arcane_scion').p.spells).toHaveLength(2);
  });
  it('停在有其他角色的格子时，秘密查看他的法术，拿走 1 个法术或 1 件魔法物品（arcane_scion#1）', () => {
    const { g, p, q } = hero('arcane_scion');
    p.spells = [];
    q.space = p.space;
    const ring = pull(g, 'ring');
    q.objects = [ring];
    const sp = pull(g, 'healing');
    q.spells = [sp];
    land(g, p, resp('char:arcane_scion', `${q.seat}:${sp.uid}`));
    expect(g.s.log.some((l) => l.to === p.seat && l.t.includes('偷看了'))).toBe(true);
    expect(p.spells).toEqual([sp]);
    expect(q.spells).toHaveLength(0);
  });
  it('任何角色获得智力时可以获得 1 个法术（arcane_scion#2）', () => {
    const { g, p, q } = hero('arcane_scion');
    p.spells = [];
    ok(drive(g, g.gainCraft(q, 1), resp('char:arcane_scion')));
    expect(p.spells).toHaveLength(1);
  });
  it('掷骰后可以弃 1 个法术或魔法物品，把结果 ±1（arcane_scion#3）', () => {
    const { g, p } = hero('arcane_scion');
    const n = p.spells.length;
    const dice = [3];
    for (const h of REG.hooks) if (h.adjustRoll) ok(drive(g, h.adjustRoll(g, p, dice, '峭壁', (d) => (d[0] >= 4 ? 1 : -1)), picks(answer('奥术后裔', '0:1'), (d) => (d.tag === 'drop' ? d.options[0].v : undefined))));
    expect(dice).toEqual([4]);
    expect(p.spells).toHaveLength(n - 1);
  });
});

describe('野蛮人', () => {
  it('开局有巨剑（barbarian#0）', () => {
    expect(hero('barbarian').p.objects.map((o) => o.id)).toEqual(['p_greatsword']);
  });
  it('不能拥有法术，法术对他无效（barbarian#1）', () => {
    const { g, p } = hero('barbarian');
    expect(spellLimit(g.s, p)).toBe(0);
    expect(spellImmune(g.s, p)).toBe(true);
    ok(drive(g, g.gainSpell(p, 1)));
    expect(p.spells).toHaveLength(0);
  });
  it('灵能战斗落败要失去生命时掷 4–6 不失去（仍然输）（barbarian#2）', () => {
    const { g, p, q } = hero('barbarian');
    q.space = p.space;
    q.craft = 20;
    q.fate = 0;
    p.fate = 0;
    fixDice(g, [3, 3, 5]);
    ok(drive(g, characterBattle(g, q, p, true), opt('life')));
    expect(p.lives).toBe(5);
    fixDice(g, [3, 3, 2]);
    ok(drive(g, characterBattle(g, q, p, true), opt('life')));
    expect(p.lives).toBe(4);
  });
  it('拜访峭壁可以改为恢复 1 条生命或 1 点命运（barbarian#3）', () => {
    const { g, p } = hero('barbarian');
    p.lives = 3;
    const r = ok(drive(g, REG.space.cx_crags(g, p, 'cx_crags'), picks(resp('char:barbarian'), answer('恢复生命还是命运', 'yes'))));
    expect(asked(r, '野蛮人在峭壁')).toBe(true);
    expect(p.lives).toBe(4);
  });
});

describe('黑骑士', () => {
  it('开局有尖刺盾（black_knight#0）', () => {
    expect(hero('black_knight').p.objects.map((o) => o.id)).toEqual(['p_spiked_shield']);
  });
  it('停在有角色的格子（或别人停到他的格子）时可以威吓：对方付 1 金币或失去 1 条生命（black_knight#1）', () => {
    const { g, p, q } = hero('black_knight');
    q.space = p.space;
    q.gold = 2;
    land(g, p, picks(resp('char:black_knight'), answer('威吓你', 'yes')));
    expect(q.gold).toBe(1);
    expect(p.gold).toBe(2);
    // 别人停到黑骑士的格子
    q.gold = 0;
    g.s.turn++;
    land(g, q, resp('char:black_knight'));
    expect(q.lives).toBe(4);
  });
  it('拜访城堡可以把生命回满，代替遭遇这一格（black_knight#2）', () => {
    const { g, p } = hero('black_knight');
    p.lives = 1;
    ok(drive(g, REG.space.cx_castle(g, p, 'cx_castle'), resp('char:black_knight')));
    expect(p.lives).toBe(lifeValue(p));
  });
});

describe('变异者', () => {
  it('开局掷 1 颗骰决定起始加成（掷 2：力量 +2、生命 +2）（mutant#0）', () => {
    const { g, p, c } = hero('mutant', { dice: [2] });
    expect(strength(g.s, p)).toBe(c.str + 2);
    expect(craft(g.s, p)).toBe(c.craft);
    expect(p.lives).toBe(c.life + 2);
  });
  it('回合开始有 2 条以上生命时可以失去 1 条生命变异，掷 2 颗骰查表（掷 10：力量 +1）（mutant#1）', () => {
    const { g, p, c } = hero('mutant', { dice: [6] });
    const lives = p.lives;
    const str = strength(g.s, p);
    fixDice(g, [4, 6]);
    menuDo(g, p, '变异');
    expect(p.lives).toBe(lives - 1);
    expect(strength(g.s, p)).toBe(str + 1);
    p.lives = 1;
    expect(REG.hooks.flatMap((h) => h.turnMenu?.(g, p) ?? []).some((o) => o.v === 'cx:mutate'), '只剩 1 条命不能变异').toBe(false);
    void c;
  });
  it('要变成蟾蜍时可以改为失去 1 条生命（mutant#2）', () => {
    const { g, p } = hero('mutant', { dice: [1] });
    const lives = p.lives;
    g.toadify(p);
    expect(p.toad).toBe(0);
    expect(p.lives).toBe(lives - 1);
  });
});

describe('拾荒者', () => {
  it('开局把遗物牌堆顶的 5 张放进冒险弃牌堆（scavenger#0）', () => {
    let n0 = 0;
    const { g } = hero('scavenger', { before: (g2) => {
      g2.s.decks.remnant = ['ancient_vault', 'hidden_power', 'lost_knowledge', 'giant_fly_k', 'salvage', 'steam_wagon'];
      n0 = g2.s.advDiscard.length;
    } });
    expect(g.s.advDiscard.length - n0).toBe(5);
    expect(g.s.decks.remnant).toEqual(['ancient_vault']);
  });
  it('可以携带任意件物品（scavenger#1）', () => {
    const { g, p } = hero('scavenger');
    p.objects = ['p_sword', 'p_axe', 'p_helmet', 'p_shield', 'p_armour', 'p_raft'].map((id) => pull(g, id));
    expect(capacity(p)).toBeGreaterThanOrEqual(p.objects.length);
  });
  it('物品视为遭遇编号 1：格上有敌人时可以先拿物品（scavenger#2）', () => {
    const { g, p } = hero('scavenger');
    p.str = 20;
    const r = meet(g, p, ['ogre', 'sword'], (d) => (d.resp?.src === 'char:scavenger' ? d.options.find((o) => o.label.includes('剑'))?.v : undefined));
    const i = r.asked.findIndex((d) => d.resp?.src === 'char:scavenger');
    const j = r.asked.findIndex((d) => d.tag === 'fight');
    expect(i).toBeGreaterThanOrEqual(0);
    expect(i < j || j < 0).toBe(true);
    expect(p.objects.map((o) => o.id)).toContain('sword');
  });
  it('回合结束可以把 1 件物品藏到角色卡上：败给别人时不会被拿走（scavenger#3）', () => {
    const { g, p, q } = hero('scavenger');
    const sword = pull(g, 'p_sword');
    p.objects = [sword];
    p.gold = 0;
    for (const h of REG.hooks) if (h.turnEnd) ok(drive(g, h.turnEnd(g, p), resp('char:scavenger', String(sword.uid))));
    expect(sword.pouched).toBe(true);
    q.space = p.space;
    q.str = 20;
    q.fate = 0;
    p.fate = 0;
    const r = ok(drive(g, characterBattle(g, q, p, false)));
    expect(r.asked.find((d) => d.tag === 'reward')!.options.some((o) => o.label.includes('剑')), '藏起的剑不能当奖励').toBe(false);
    expect(p.objects).toContain(sword);
  });
  it('移动骰掷出 1 时可以拾荒：拿走冒险弃牌堆最上面的 1 件物品，回合结束（scavenger#4）', () => {
    const { g, p } = hero('scavenger');
    g.s.advDiscard.push('sword', 'ogre');
    let stopped = false;
    for (const h of REG.hooks) if (h.moveRoll && !stopped) {
      const r = drive(g, h.moveRoll(g, p, 1, true), resp('char:scavenger'));
      if (r.thrown) throw r.thrown;
      if (r.stop) stopped = true;
    }
    expect(stopped).toBe(true);
    expect(p.objects.map((o) => o.id)).toEqual(['sword']);
    expect(g.s.advDiscard.at(-1)).toBe('ogre');
    void resolveCards;
  });
});
