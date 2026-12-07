// 基础游戏 14 名角色：逐条能力的行为测试（测试名里的（id#下标）对应角色卡 abilities 的条目，见覆盖率检查）
import { describe, expect, it } from 'vitest';
import { CARD, answer, asked, countDice, decisionOf, drive, fixDice, hero, label, meet, menuOf, offered, ok, once, opt, pull, resp, sayNo, sayYes, yesTo } from './helpers/abilitykit';
import { canEvadeIn, craft, spellLimit, strength, weaponPicks } from '../src/engine/stats';
import { characterBattle, encounterCharacter } from '../src/engine/combat';
import { drawCards, encounterSpace, innerSpace, pray, resolveCards, spaceEffect } from '../src/engine/encounter';
import { resolvePlace } from '../src/engine/effects';
import { openPortal } from '../src/engine/turn';
import { castSpell } from '../src/engine/game';
import { viewFor } from '../src/engine/view';
import { DEFAULT_ASK, autoAnswer } from '../src/client/game/autoskip';
import type { Decision } from '../src/engine/types';

/** 某座位战斗前的准备询问 */
const prepOf = (r: { asked: Decision[] }, seat: number) => r.asked.find((d) => d.tag === 'fight' && d.seat === seat);

describe('刺客', () => {
  it('攻击生物时可以暗杀；被别的角色攻击时不能暗杀（assassin#0）', () => {
    const { g, p, q } = hero('assassin');
    const r = meet(g, p, ['goblin'], opt('roll'));
    expect(offered(r, 'assassinate')).toBe(true);
    q.space = p.space;
    const r2 = ok(drive(g, characterBattle(g, q, p, false), opt('roll')));
    expect(prepOf(r2, 0)!.options.some((o) => o.v === 'assassinate')).toBe(false);
  });
  it('暗杀时对手不掷骰；赢了只能让败者失去 1 条生命，不能拿金币或物品（assassin#1）', () => {
    const { g, p, q } = hero('assassin');
    q.space = p.space;
    q.gold = 3;
    q.objects = [pull(g, 'p_sword')];
    p.str = 10;
    p.fate = 0;
    let chosen = false;
    const r = ok(drive(g, characterBattle(g, p, q, false), (d) => {
      if (d.tag === 'fight' && d.seat === 0) {
        if (!chosen) return (chosen = true), 'assassinate';
        return 'roll';
      }
      return undefined;
    }));
    expect(g.s.log.some((l) => l.t.includes('被暗杀'))).toBe(true);
    const reward = r.asked.find((d) => d.tag === 'reward')!;
    expect(reward.options.map((o) => o.v)).toEqual(['life']);
    expect(q.lives).toBe(4);
    expect(q.gold).toBe(3);
  });
  it('在谕令王冠上不能暗杀（assassin#2）', () => {
    const { g, p, q } = hero('assassin');
    p.space = q.space = 'crown';
    const r = ok(drive(g, characterBattle(g, p, q, false), opt('roll')));
    expect(prepOf(r, 0)!.options.some((o) => o.v === 'assassinate')).toBe(false);
  });
});

describe('德鲁伊', () => {
  it('开局 1 个法术（druid#0）', () => {
    expect(hero('druid').p.spells).toHaveLength(1);
  });
  it('可以随意改变阵营：回合菜单可换、遭遇看阵营的牌之前可换；换阵营要丢下不合阵营的物品（druid#1）', () => {
    const { g, p } = hero('druid');
    const m = menuOf(g, p);
    expect(m.options.map((o) => o.v)).toEqual(expect.arrayContaining(['align:good', 'align:evil']));
    // 带着符文剑（善良不能持有）在礼拜堂换成善良：符文剑丢下
    p.space = 'o6';
    p.lives = 2;
    p.objects = [pull(g, 'runesword')];
    ok(drive(g, spaceEffect(g, p, 'chapel'), (d) => (d.prompt.includes('德鲁伊') ? 'good' : d.prompt.includes('礼拜堂') ? 'heal' : undefined)));
    expect(p.align).toBe('good');
    expect(p.objects).toHaveLength(0);
    expect(p.lives).toBe(4);
  });
  it('停在树林可以把法术补满（druid#2）', () => {
    const { g, p } = hero('druid');
    p.space = 'o3';
    g.s.spaces.o3.cards = [pull(g, 'bag_of_gold')];
    ok(drive(g, encounterSpace(g, p), resp('char:druid')));
    expect(p.spells.length).toBe(spellLimit(g.s, p));
  });
});

describe('矮人', () => {
  it('在峭壁、深渊可以选择不掷骰（dwarf#0）', () => {
    const { g, p } = hero('dwarf');
    for (const kind of ['crags', 'chasm']) {
      const dice = countDice(g, [1]);
      const r = ok(drive(g, spaceEffect(g, p, kind), sayNo));
      expect(asked(r, '要不要掷骰'), kind).toBe(true);
      expect(dice.n, kind).toBe(0);
    }
  });
  it('在丘陵可以回避生物（dwarf#1）', () => {
    const { g, p } = hero('dwarf');
    p.space = 'o5';
    expect(canEvadeIn(p)).toContain('矮人');
    const r = meet(g, p, ['ogre'], opt('evade'));
    expect(offered(r, 'evade')).toBe(true);
    expect(p.lives).toBe(5);
    expect(g.s.spaces.o5.cards.map((c) => c.id)).toEqual(['ogre']);
  });
  it('在洞穴掷骰后可以 +1（2 → 3：不用打哥布林）（dwarf#2）', () => {
    const { g, p } = hero('dwarf');
    p.fate = 0;
    fixDice(g, [2]);
    const cave = pull(g, 'cave');
    g.s.spaces[p.space].cards = [cave];
    const r = ok(drive(g, resolvePlace(g, p, cave), resp('char:dwarf')));
    expect(asked(r, '矮人可以 +1')).toBe(true);
    expect(g.s.log.some((l) => l.t.includes('哥布林'))).toBe(false);
  });
  it('用智力开威能之门只掷 1 颗骰（dwarf#3）', () => {
    const { g, p } = hero('dwarf');
    p.space = 'm0';
    const dice = countDice(g, [3]);
    const r = ok(drive(g, openPortal(g, p), opt('craft')));
    expect(decisionOf(r, '威能之门')!.options.find((o) => o.v === 'craft')!.label).toContain('1 颗骰');
    expect(dice.n).toBe(1);
    expect(p.space).toBe('i0');
  });
  it('在矿坑只掷 2 颗骰（dwarf#4）', () => {
    const { g, p } = hero('dwarf');
    p.space = 'i1';
    p.fate = 0;
    const dice = countDice(g, [1, 1]);
    ok(drive(g, innerSpace(g, p, 'mines')));
    expect(dice.n).toBe(2);
  });
  it('迷宫对他无效（智力不到 5 也不失去回合）（dwarf#5）', () => {
    const { g, p } = hero('dwarf');
    const maze = pull(g, 'maze');
    g.s.spaces[p.space].cards = [maze];
    expect(craft(g.s, p)).toBeLessThan(5);
    ok(drive(g, resolvePlace(g, p, maze)));
    expect(p.miss).toBe(0);
  });
});

describe('精灵', () => {
  it('在森林可以选择不掷骰（elf#0）', () => {
    const { g, p } = hero('elf');
    const dice = countDice(g, [1]);
    const r = ok(drive(g, spaceEffect(g, p, 'forest'), sayNo));
    expect(asked(r, '森林：要不要掷骰')).toBe(true);
    expect(dice.n).toBe(0);
  });
  it('在树林可以回避生物（elf#1）', () => {
    const { g, p } = hero('elf');
    p.space = 'o3';
    expect(canEvadeIn(p)).toContain('精灵');
    const r = meet(g, p, ['ogre'], opt('evade'));
    expect(offered(r, 'evade')).toBe(true);
    expect(p.lives).toBe(4);
  });
  it('在树林可以不掷骰，穿行到同区域另一片树林（elf#2）', () => {
    const { g, p } = hero('elf');
    p.space = 'o3';
    expect(menuOf(g, p).options.some((o) => o.v === 'elfwoods')).toBe(true);
    p.space = 'o22';
    expect(menuOf(g, p).options.some((o) => o.v === 'elfwoods'), '森林不算树林').toBe(false);
  });
});

describe('食尸鬼', () => {
  it('攻击角色时可以选灵能战斗；被攻击时由攻击方决定，不能改成灵能战斗（ghoul#0）', () => {
    const { g, p, q } = hero('ghoul');
    q.space = p.space;
    const r = ok(drive(g, encounterCharacter(g, p, q), opt('psychic')));
    expect(r.asked[0].options.some((o) => o.v === 'psychic')).toBe(true);
    const r2 = ok(drive(g, encounterCharacter(g, q, p), opt('battle')));
    expect(r2.asked[0].options.some((o) => o.v === 'psychic'), '普通角色攻击食尸鬼时没有灵能攻击').toBe(false);
  });
  it('灵能战斗击败角色并让他失去 1 条生命：这条生命加到自己身上（ghoul#1）', () => {
    const { g, p, q } = hero('ghoul');
    q.space = p.space;
    p.fate = 0;
    q.fate = 0;
    fixDice(g, [6, 1]);
    ok(drive(g, characterBattle(g, p, q, true), opt('life')));
    expect(q.lives).toBe(4);
    expect(p.lives).toBe(5);
  });
  it('战斗中杀死敌人：问要不要复活成随从（ghoul#2）', () => {
    const { g, p } = hero('ghoul');
    p.str = 20;
    const r = meet(g, p, ['goblin'], answer('复活成随从', 'yes'));
    expect(asked(r, '复活成随从')).toBe(true);
    expect(p.followers.map((f) => f.id)).toEqual(['goblin']);
    expect(p.followers[0].raised).toBe(true);
    expect(p.trophies).toHaveLength(0);
  });
  it('复活询问在默认的“有意义时询问”档不会被自动跳过（之前弱敌人直接收成战利品）（ghoul#2）', () => {
    for (const id of ['wild_boar', 'goblin', 'ogre', 'dragon']) {
      const { g, p } = hero('ghoul');
      p.str = 30;
      const r = meet(g, p, [id], answer('复活成随从', 'no'));
      const d = decisionOf(r, '复活成随从');
      expect(d, id).toBeDefined();
      expect(autoAnswer(d!, DEFAULT_ASK), id).toBeNull();
    }
  });
  it('AI 会把杀死的敌人复活成随从（ghoul#2）', () => {
    const { g, p } = hero('ghoul');
    p.str = 20;
    meet(g, p, ['goblin']);
    expect(p.followers.map((f) => f.id)).toEqual(['goblin']);
  });
  it('复活的随从在之后一场战斗里把力量加到攻击点数上，战后化为尘土（ghoul#2）', () => {
    const { g, p } = hero('ghoul');
    p.fate = 0;
    const gob = pull(g, 'goblin');
    gob.raised = true;
    p.followers = [gob];
    // 食尸鬼力量 2 对大地精 3，双方骰子都是 3：不派随从 5 比 6 输，派出哥布林（+2）7 比 6 赢
    fixDice(g, [], 3);
    const r = meet(g, p, ['hobgoblin'], (d) => (d.tag === 'fight' ? (d.options.some((o) => o.v === `raised:${gob.uid}`) ? `raised:${gob.uid}` : 'roll') : undefined));
    expect(offered(r, `raised:${gob.uid}`)).toBe(true);
    expect(p.trophies.map((t) => t.id).concat(p.followers.map((f) => f.id))).toContain('hobgoblin');
    expect(p.followers.some((f) => f === gob)).toBe(false);
    expect(p.lives).toBe(4);
  });
  it('每场战斗只能用一名复活的随从（ghoul#2）', () => {
    const { g, p } = hero('ghoul');
    p.str = 20;
    const a = pull(g, 'goblin');
    const b = pull(g, 'wolf');
    a.raised = b.raised = true;
    p.followers = [a, b];
    const r = meet(g, p, ['hobgoblin'], (d) => (d.tag === 'fight' ? (d.options.find((o) => o.v.startsWith('raised:'))?.v ?? 'roll') : sayNo(d)));
    const preps = r.asked.filter((d) => d.tag === 'fight');
    expect(preps.length).toBe(2);
    expect(preps[1].options.some((o) => o.v.startsWith('raised:'))).toBe(false);
    expect(p.followers).toHaveLength(1);
  });
  it('灵能战斗杀死的敌人不能复活（ghoul#2）', () => {
    const { g, p } = hero('ghoul');
    p.craft = 20;
    const r = meet(g, p, ['spectre']);
    expect(asked(r, '复活成随从')).toBe(false);
    expect(p.trophies.map((t) => t.id)).toEqual(['spectre']);
  });
  it('扩展敌人自己结算击杀（拿非利人）收进战利品后也能复活（ghoul#2）', () => {
    const { g, p } = hero('ghoul', { packs: ['base', 'harbinger'] });
    p.str = 20;
    const r = meet(g, p, ['nephilim'], answer('复活成随从', 'yes'));
    expect(asked(r, '复活成随从')).toBe(true);
    expect(p.followers.map((f) => f.id)).toEqual(['nephilim']);
    expect(p.trophies).toHaveLength(0);
  });
});

describe('吟游诗人', () => {
  it('动物和龙不会攻击他，但他可以选择攻击（minstrel#0）', () => {
    for (const id of ['wolf', 'dragon']) {
      const { g, p } = hero('minstrel');
      const r = meet(g, p, [id], opt('leave'));
      expect(decisionOf(r, '不会攻击')!.options.some((o) => o.v === 'attack'), id).toBe(true);
      expect(p.lives, id).toBe(4);
      expect(g.s.spaces[p.space].cards.map((c) => c.id), id).toEqual([id]);
    }
  });
  it('魅惑动物：掷骰大于它的力量就成为随从，战斗中加上力量；每场只用一只（minstrel#1）', () => {
    const { g, p } = hero('minstrel');
    p.fate = 0;
    fixDice(g, [2]);
    meet(g, p, ['wolf'], opt('charm'));
    expect(p.followers, '掷 2 不大于恶狼的 2：失败').toHaveLength(0);
    fixDice(g, [6]);
    meet(g, p, ['wolf'], opt('charm'));
    expect(p.followers.map((f) => f.id)).toEqual(['wolf']);
    const bear = pull(g, 'bear');
    bear.charmed = true;
    p.followers.push(bear);
    const base = strength(g.s, p, { battle: true });
    meet(g, p, ['goblin'], opt('roll'));
    const fight = g.s.log.filter((l) => l.fight).at(-1)!.fight!;
    expect(fight.a.base, '只加最强的一只（熊 +3）').toBe(base + 3);
  });
  it('可以带走停留格上角色的少女和公主（minstrel#2）', () => {
    const { g, p, q } = hero('minstrel');
    q.space = p.space;
    q.followers = [pull(g, 'maiden'), pull(g, 'guide')];
    const r = ok(drive(g, encounterCharacter(g, p, q), opt('takeMaiden')));
    expect(decisionOf(r, '带走哪名随从')!.options.map((o) => o.label)).toEqual(['少女']);
    expect(p.followers.map((f) => f.id)).toEqual(['maiden']);
  });
});

describe('武僧', () => {
  it('战斗中把智力加到力量上（monk#0）', () => {
    const { g, p } = hero('monk');
    expect(strength(g.s, p, { battle: true }) - strength(g.s, p)).toBe(craft(g.s, p));
  });
  it('祈祷掷骰后可以 +1（礼拜堂掷 4 → 5：获得 1 条生命）（monk#1）', () => {
    const { g, p } = hero('monk');
    p.fate = 0;
    fixDice(g, [4]);
    ok(drive(g, pray(g, p, 'chapel')));
    expect(p.lives).toBe(5);
  });
  it('战斗中不能用武器和盔甲（monk#2）', () => {
    const { g, p } = hero('monk');
    p.objects = [pull(g, 'p_sword'), pull(g, 'p_helmet')];
    expect(weaponPicks(g.s, p, { battle: true })).toHaveLength(0);
    p.fate = 0;
    fixDice(g, [6]);
    ok(drive(g, g.loseLife(p, 1, '战斗', { armour: true, fight: true }), sayYes));
    expect(p.lives, '头盔掷 6 也挡不住').toBe(3);
  });
  it('信仰之盾也是盔甲：武僧同样不能用（monk#2）', () => {
    const { g, p } = hero('monk', { packs: ['base', 'dungeon'] });
    p.objects = [pull(g, 'shield_of_faith')];
    p.fate = 0;
    fixDice(g, [6]);
    ok(drive(g, g.loseLife(p, 1, '战斗', { armour: true, fight: true }), sayYes));
    expect(p.lives).toBe(3);
  });
});

describe('牧师', () => {
  it('开局 1 个法术（priest#0）', () => {
    expect(hero('priest').p.spells).toHaveLength(1);
  });
  it('祈祷掷骰后可以 +1（priest#1）', () => {
    const { g, p } = hero('priest');
    p.fate = 0;
    fixDice(g, [4]);
    ok(drive(g, pray(g, p, 'chapel')));
    expect(p.lives).toBe(5);
  });
  it('可以不经灵能战斗直接消灭灵体：不留作战利品，获得 1 个法术（priest#2）', () => {
    const { g, p } = hero('priest');
    p.spells = [];
    const r = meet(g, p, ['spectre'], yesTo('直接消灭'));
    expect(asked(r, '直接消灭')).toBe(true);
    expect(g.s.spaces[p.space].cards).toHaveLength(0);
    expect(p.trophies).toHaveLength(0);
    expect(p.spells).toHaveLength(1);
  });
  it('战斗中不能用武器（盔甲照常）（priest#3）', () => {
    const { g, p } = hero('priest');
    p.objects = [pull(g, 'p_sword'), pull(g, 'p_helmet')];
    expect(weaponPicks(g.s, p, { battle: true })).toHaveLength(0);
    p.fate = 0;
    fixDice(g, [6]);
    ok(drive(g, g.loseLife(p, 1, '战斗', { armour: true, fight: true }), sayYes));
    expect(p.lives).toBe(4);
  });
});

describe('女先知', () => {
  it('开局 1 个法术（prophetess#0）', () => {
    expect(hero('prophetess').p.spells).toHaveLength(1);
  });
  it('施放最后一个法术后再得 1 个（prophetess#1）', () => {
    const { g, p } = hero('prophetess');
    p.lives = 2;
    p.spells = [pull(g, 'healing')];
    p.castMax = 1;
    ok(drive(g, castSpell(g, p, p.spells[0])));
    expect(p.spells).toHaveLength(1);
  });
  it('抽冒险牌时可以弃掉 1 张再补抽，补抽的必须遭遇（prophetess#2）', () => {
    const { g, p } = hero('prophetess');
    p.space = 'o1';
    g.s.spaces.o1.cards = [];
    g.s.adventure.push('bag_of_gold', 'ogre');
    const r = ok(drive(g, drawCards(g, p, 1), label('食人魔')));
    expect(r.asked[0].resp?.src).toBe('char:prophetess');
    expect(g.s.spaces.o1.cards.map((c) => c.id)).toEqual(['bag_of_gold']);
    expect(g.s.advDiscard.at(-1)).toBe('ogre');
  });
  it('可以随时查看别人的法术（prophetess#3）', () => {
    const { g, q } = hero('prophetess');
    q.spells = [pull(g, 'healing')];
    expect(viewFor(g, 0).players[1].spells.map((c) => c.id)).toEqual(['healing']);
    expect(viewFor(g, 2).players[1].spells, '别人看不到').toHaveLength(0);
  });
});

describe('女术士', () => {
  it('开局 1 个法术（sorceress#0）', () => {
    expect(hero('sorceress').p.spells).toHaveLength(1);
  });
  it('攻击角色时可以选灵能战斗（sorceress#1）', () => {
    const { g, p, q } = hero('sorceress');
    q.space = p.space;
    q.fate = 0;
    p.fate = 0;
    fixDice(g, [6, 1]);
    const r = ok(drive(g, encounterCharacter(g, p, q), (d) => (d.tag === 'pvp' ? 'psychic' : d.tag === 'reward' ? 'life' : undefined)));
    expect(r.asked[0].options.some((o) => o.v === 'psychic')).toBe(true);
    expect(g.s.log.filter((l) => l.fight).at(-1)!.fight!.psychic).toBe(true);
  });
  it('蛊惑同格角色：善良要掷 6，中立 5–6，邪恶 4–6（sorceress#2）', () => {
    const cases: [('good' | 'neutral' | 'evil'), number, boolean][] = [['good', 5, false], ['good', 6, true], ['neutral', 4, false], ['neutral', 5, true], ['evil', 3, false], ['evil', 4, true]];
    for (const [align, roll, win] of cases) {
      const { g, p, q } = hero('sorceress');
      q.space = p.space;
      q.align = align;
      q.gold = 2;
      p.fate = 0;
      fixDice(g, [roll]);
      ok(drive(g, encounterCharacter(g, p, q), (d) => (d.tag === 'pvp' ? 'beguile' : d.tag === 'reward' ? 'gold' : undefined)));
      expect(q.gold, `${align} 掷 ${roll}`).toBe(win ? 1 : 2);
    }
  });
  it('可以带走同格角色的随从，少女、独角兽、公主除外（sorceress#3）', () => {
    const { g, p, q } = hero('sorceress');
    q.space = p.space;
    q.followers = [pull(g, 'maiden'), pull(g, 'unicorn'), pull(g, 'princess'), pull(g, 'guide')];
    const r = ok(drive(g, encounterCharacter(g, p, q), opt('takeFollower')));
    expect(decisionOf(r, '带走哪名随从')!.options.map((o) => o.label)).toEqual(['向导']);
    expect(p.followers.map((f) => f.id)).toEqual(['guide']);
  });
});

describe('盗贼', () => {
  it('从同格角色那里拿走 1 件物品（thief#0）', () => {
    const { g, p, q } = hero('thief');
    q.space = p.space;
    q.gold = 0;
    const sword = pull(g, 'p_sword');
    q.objects = [sword];
    ok(drive(g, encounterCharacter(g, p, q), (d) => (d.tag === 'pvp' ? 'steal' : d.tag === 'reward' ? String(sword.uid) : undefined)));
    expect(p.objects).toContain(sword);
    expect(q.objects).toHaveLength(0);
  });
  it('拜访村庄 / 集市时从购买牌堆免费拿 1 张（thief#1）', () => {
    const { g, p } = hero('thief');
    p.space = 'o0';
    const r = ok(drive(g, spaceEffect(g, p, 'village'), (d) => (d.prompt.includes('盗贼') ? 'p_sword' : d.tag === 'choice' ? d.options.at(-1)!.v : undefined)));
    expect(asked(r, '盗贼：从购买牌堆免费拿')).toBe(true);
    expect(p.objects.map((o) => o.id)).toContain('p_sword');
    expect(p.gold).toBe(1);
    const market = pull(g, 'market');
    g.s.spaces[p.space].cards = [market];
    const r2 = ok(drive(g, resolvePlace(g, p, market), (d) => (d.prompt.includes('盗贼') ? 'p_axe' : undefined)));
    expect(asked(r2, '盗贼：从购买牌堆免费拿')).toBe(true);
    expect(p.objects.map((o) => o.id)).toContain('p_axe');
  });
});

describe('巨魔', () => {
  it('在峭壁可以选择不掷骰（troll#0）', () => {
    const { g, p } = hero('troll');
    const dice = countDice(g, [1]);
    const r = ok(drive(g, spaceEffect(g, p, 'crags'), sayNo));
    expect(asked(r, '峭壁：要不要掷骰')).toBe(true);
    expect(dice.n).toBe(0);
  });
  it('移动骰掷出 6 可以再生：恢复 1 条生命，回合结束（troll#1）', async () => {
    const { turn } = await import('../src/engine/turn');
    const { g, p } = hero('troll');
    p.lives = 3;
    p.fate = 0;
    fixDice(g, [6]);
    const r = ok(drive(g, turn(g, p), resp('char:troll')));
    expect(asked(r, '再生')).toBe(true);
    expect(p.lives).toBe(4);
    expect(p.space).toBe('o8');
  });
});

describe('战士', () => {
  it('战斗中掷 2 颗骰取较高的（warrior#0）', () => {
    const { g, p } = hero('warrior');
    p.fate = 0;
    // 战士 4 对食人魔 5：骰子 1、6 取 6，对食人魔的 3：10 比 8 赢
    fixDice(g, [1, 6], 3);
    meet(g, p, ['ogre'], opt('roll'));
    const f = g.s.log.filter((l) => l.fight).at(-1)!.fight!;
    expect(f.a.roll).toEqual([1, 6]);
    expect(f.result).toBe('win');
    expect(p.trophies.map((t) => t.id)).toEqual(['ogre']);
  });
  it('可以同时用两件武器（warrior#1）', () => {
    const { g, p } = hero('warrior');
    p.objects = [pull(g, 'p_sword'), pull(g, 'p_axe')];
    expect(weaponPicks(g.s, p, { battle: true })).toHaveLength(2);
    expect(strength(g.s, p, { battle: true }) - strength(g.s, p)).toBe(2);
  });
});

describe('巫师', () => {
  it('开局 2 个法术（wizard#0）', () => {
    expect(hero('wizard').p.spells).toHaveLength(2);
  });
  it('始终至少 1 个法术：施放最后一个后再得 1 个；被弃光后也补 1 个（wizard#1）', () => {
    const { g, p } = hero('wizard');
    p.lives = 2;
    p.spells = [pull(g, 'healing')];
    p.castMax = 1;
    ok(drive(g, castSpell(g, p, p.spells[0])));
    expect(p.spells).toHaveLength(1);
    expect(spellLimit(g.s, p)).toBeGreaterThanOrEqual(1);
  });
  it('攻击角色时可以选灵能战斗（wizard#2）', () => {
    const { g, p, q } = hero('wizard');
    q.space = p.space;
    const r = ok(drive(g, encounterCharacter(g, p, q), opt('battle')));
    expect(r.asked[0].options.some((o) => o.v === 'psychic')).toBe(true);
  });
});

void CARD;
void once;
void resolveCards;
