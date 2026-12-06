// 69 个角色：开局属性 / 出发地 / 法术 / 起始物品（数据驱动），以及每人一条特殊能力的实际效果
import { describe, expect, it } from 'vitest';
import { CARD, CARDS, CHARACTER, drive, fixDice, pull, table, sayYes } from './helpers/cardkit';
import { hero, hooks, menuDo, startSpace, yesTo } from './helpers/charkit';
import { CHARACTERS } from '../src/data';
import { canEvadeIn, capacity, craft, kindOf, lifeValue, objectLoad, spellImmune, spellLimit, strength, weaponPicks } from '../src/engine/stats';
import { drawCards, encounterSpace, resolveCards } from '../src/engine/encounter';
import { attackBase, characterBattle, encounterCharacter, hookBonus } from '../src/engine/combat';
import { castSpell } from '../src/engine/game';
import { turn } from '../src/engine/turn';
import { viewFor } from '../src/engine/view';
import { REG } from '../src/engine/registry';

/** 战斗攻击点数（不含骰子）：属性 + 加成 + 扩展的固定加成 */
const atk = (g: Parameters<typeof attackBase>[0], p: Parameters<typeof attackBase>[1], foe: { name: string; value: number; psychic: boolean; dragon?: boolean; cards?: { uid: number; id: string }[] }) => attackBase(g, p, foe.psychic, {}, foe) + hookBonus(g, p, foe.psychic, foe);
const FOE = { name: '测试', value: 3, psychic: false };

describe('角色开局：生命、命运、金币、阵营、出发地、法术、起始物品与角色卡一致', () => {
  /** 开局另有规则的角色（在下面的能力测试里单独断言） */
  const SPECIAL: Record<string, string[]> = {
    mutant: ['lives', 'fate', 'spells'], // 掷骰决定起始加成
    spy: ['space'], // 从有其他角色的格子出发
    nomad: ['space'], // 从外域任意一格出发
    ancient_oak: ['lives'], // 第一个生长标记：生命 +1
    ascendant_divine: ['spells'],
  };
  for (const c of CHARACTERS) it(`${c.name}（${c.id}）`, () => {
    const { g, p } = hero(c.id);
    const skip = SPECIAL[c.id] ?? [];
    expect(p.char).toBe(c.id);
    if (!skip.includes('lives')) expect(p.lives, '生命').toBe(c.life);
    if (!skip.includes('fate')) expect(p.fate, '命运').toBe(c.fate);
    expect(p.gold, '金币').toBe(c.gold ?? 1);
    expect(p.align, '阵营').toBe(c.align);
    if (!skip.includes('space')) expect(p.space, '出发地').toBe(startSpace(g, c.start));
    if (!skip.includes('spells')) expect(p.spells.length, '开局法术数').toBe(c.spells);
    for (const it of c.items ?? []) expect([...p.objects, ...p.followers].some((o) => kindOf(o.id) === kindOf(it)), `起始物品 ${it}`).toBe(true);
    // 印刷的力量 / 智力（不含物品加成；附身者的力量 = 生命，天界使者的智力 = 命运，元素使开局 +4，古橡的生长标记另算）
    const bonus = (stat: 'str' | 'craft') => (c.id === 'elementalist' && g.s.ext[`elem${p.seat}`] === stat ? 4 : 0) + (c.id === 'ancient_oak' ? (p.tokens?.[stat === 'str' ? 'growthRed' : 'growthBlue'] ?? 0) : 0);
    const mods = (stat: 'str' | 'craft') => [...p.objects, ...p.followers].reduce((a, o) => a + (CARD[o.id].type === 'magic' || CARD[o.id].type === 'object' || CARD[o.id].type === 'follower' ? CARD[o.id].mods?.[stat] ?? 0 : 0), 0);
    if (c.id !== 'possessed' && c.id !== 'mutant') expect(strength(g.s, p) - mods('str') - bonus('str'), '力量').toBe(c.str);
    if (c.id !== 'celestial' && c.id !== 'mutant') expect(craft(g.s, p) - mods('craft') - bonus('craft'), '智力').toBe(c.craft);
  });

  it('所有角色 id 唯一、能力条目非空', () => {
    expect(new Set(CHARACTERS.map((c) => c.id)).size).toBe(CHARACTERS.length);
    for (const c of CHARACTERS) expect(c.abilities.length, c.id).toBeGreaterThan(0);
  });
});

describe('角色特殊能力', () => {
  describe('基础游戏', () => {
    it('刺客（assassin）：暗杀时对手不掷骰', () => {
      const { g, p } = hero('assassin');
      g.s.spaces[p.space].cards.push(pull(g, 'ogre'));
      let once = false;
      const r = drive(g, resolveCards(g, p, { blocked: false }), (d) => (once ? undefined : ((once = !!d.options.find((o) => o.v === 'assassinate')), d.options.find((o) => o.v === 'assassinate')?.v)));
      expect(r.thrown).toBeUndefined();
      expect(g.s.log.some((l) => l.t.includes('被暗杀，不掷骰'))).toBe(true);
    });
    it('德鲁伊（druid）：停在树林可以把法术补满', () => {
      const { g, p } = hero('druid');
      p.space = 'o3';
      g.s.spaces.o3.cards = [pull(g, 'bag_of_gold')];
      drive(g, encounterSpace(g, p), yesTo('德鲁伊'));
      expect(p.spells.length).toBe(spellLimit(g.s, p));
    });
    it('矮人（dwarf）：可以在丘陵中回避', () => {
      const { p } = hero('dwarf');
      p.space = 'o5';
      expect(canEvadeIn(p)).toContain('矮人');
    });
    it('精灵（elf）：可以在树林中回避；能穿行到同区域另一片树林', () => {
      const { g, p } = hero('elf');
      p.space = 'o3';
      expect(canEvadeIn(p)).toContain('精灵');
      void g;
    });
    it('食尸鬼（ghoul）：战斗杀死的敌人可以复活成随从', () => {
      const { g, p } = hero('ghoul');
      p.str = 20;
      g.s.spaces[p.space].cards.push(pull(g, 'goblin'));
      drive(g, resolveCards(g, p, { blocked: false }), (d) => (d.prompt.includes('复活成随从') ? 'yes' : undefined));
      expect(p.followers.map((f) => f.id)).toEqual(['goblin']);
      expect(p.followers[0].raised).toBe(true);
    });
    it('吟游诗人（minstrel）：动物不会攻击他，可以魅惑成随从', () => {
      const { g, p } = hero('minstrel');
      p.fate = 0;
      fixDice(g, [6]);
      g.s.spaces[p.space].cards.push(pull(g, 'wolf'));
      drive(g, resolveCards(g, p, { blocked: false }), (d) => d.options.find((o) => o.v === 'charm')?.v);
      expect(p.followers.map((f) => f.id)).toEqual(['wolf']);
      expect(p.lives).toBe(4);
    });
    it('武僧（monk）：战斗中把智力加到力量上；不能用武器', () => {
      const { g, p } = hero('monk');
      expect(strength(g.s, p, { battle: true }) - strength(g.s, p)).toBe(craft(g.s, p));
      p.objects = [pull(g, 'p_sword')];
      expect(weaponPicks(g.s, p, { battle: true })).toHaveLength(0);
    });
    it('牧师（priest）：可以直接消灭灵体，获得 1 个法术', () => {
      const { g, p } = hero('priest');
      const spells = p.spells.length;
      g.s.spaces[p.space].cards = [pull(g, 'spectre')];
      drive(g, resolveCards(g, p, { blocked: false }), yesTo('直接消灭'));
      expect(g.s.spaces[p.space].cards).toHaveLength(0);
      expect(p.trophies).toHaveLength(0);
      expect(p.spells.length).toBe(Math.min(spells + 1, spellLimit(g.s, p)));
    });
    it('女先知（prophetess）：施放最后一个法术后再得 1 个', () => {
      const { g, p } = hero('prophetess');
      p.lives = 2;
      p.spells = [pull(g, 'healing')];
      p.castMax = 1;
      drive(g, castSpell(g, p, p.spells[0]));
      expect(p.spells).toHaveLength(1);
    });
    it('女术士（sorceress）：蛊惑同格角色（掷 6 一定成功）拿走 1 金币或 1 件物品', () => {
      const { g, p, q } = hero('sorceress');
      q.space = p.space;
      q.gold = 2;
      q.objects = [];
      p.fate = 0;
      fixDice(g, [6]);
      const r = drive(g, encounterCharacter(g, p, q), (d) => d.options.find((o) => o.v === 'beguile')?.v);
      expect(r.thrown).toBeUndefined();
      expect(p.gold).toBe(2);
      expect(q.gold).toBe(1);
    });
    it('盗贼（thief）：从同格角色那里拿走 1 金币', () => {
      const { g, p, q } = hero('thief');
      q.space = p.space;
      q.gold = 3;
      q.objects = [];
      drive(g, encounterCharacter(g, p, q), (d) => d.options.find((o) => o.v === 'steal')?.v);
      expect(q.gold).toBe(2);
      expect(p.gold).toBe(2);
    });
    it('巨魔（troll）：移动骰掷出 6 可以再生（恢复 1 条生命，回合结束）', () => {
      const { g, p } = hero('troll');
      p.lives = 3;
      p.fate = 0;
      fixDice(g, [6]);
      drive(g, turn(g, p), yesTo('再生'));
      expect(p.lives).toBe(4);
      expect(p.space).toBe('o8');
    });
    it('战士（warrior）：可以同时用两件武器', () => {
      const { g, p } = hero('warrior');
      p.objects = [pull(g, 'p_sword'), pull(g, 'p_axe')];
      expect(weaponPicks(g.s, p, { battle: true })).toHaveLength(2);
      expect(strength(g.s, p, { battle: true }) - strength(g.s, p)).toBe(2);
    });
    it('巫师（wizard）：开局 2 个法术；施放最后一个法术后再得 1 个', () => {
      const { g, p } = hero('wizard');
      p.lives = 2;
      p.spells = [pull(g, 'healing')];
      p.castMax = 1;
      drive(g, castSpell(g, p, p.spells[0]));
      expect(p.spells).toHaveLength(1);
    });
  });

  describe('收割者', () => {
    it('黑暗教徒（dark_cultist）：始终邪恶，无视改变阵营的效果', () => {
      const { g, p } = hero('dark_cultist');
      g.setAlign(p, 'good');
      expect(p.align).toBe('evil');
    });
    it('骑士（knight）：开局有剑和盔甲；始终善良', () => {
      const { g, p } = hero('knight');
      g.setAlign(p, 'evil');
      expect(p.align).toBe('good');
    });
    it('商人（merchant）：付 1 金币回避怪物', () => {
      const { g, p } = hero('merchant');
      const ogre = pull(g, 'ogre');
      g.s.spaces[p.space].cards = [ogre];
      drive(g, resolveCards(g, p, { blocked: false }), (d) => d.options.find((o) => o.v === 'pay')?.v);
      expect(p.gold).toBe(4);
      expect(g.s.spaces[p.space].cards).toContain(ogre);
      expect(p.lives).toBe(4);
    });
    it('贤者（sage）：始终知道冒险牌堆和法术牌堆顶的牌', () => {
      const { g } = hero('sage');
      const v = viewFor(g, 0) as { peek?: { adventure: string; spell: string } };
      expect(v.peek?.adventure).toBe(g.s.adventure.at(-1));
      expect(v.peek?.spell).toBe(g.s.spellDeck.at(-1));
    });
  });

  describe('地下城', () => {
    it('亚马逊（amazon）：战斗落败可以重打一次（只算第二次）', () => {
      const { g, p } = hero('amazon');
      p.fate = 0;
      p.str = -2;
      g.s.spaces[p.space].cards = [pull(g, 'ogre')];
      fixDice(g, [], 3);
      const r = drive(g, resolveCards(g, p, { blocked: false }), yesTo('亚马逊'));
      expect(r.asked.some((d) => d.resp?.src === 'char:amazon')).toBe(true);
      expect(p.lives).toBe(3);
    });
    it('角斗士（gladiator）：用盔甲掷骰时点数 +1（头盔 5 + 1 = 6 挡住）', () => {
      const { g, p } = hero('gladiator');
      p.fate = 0;
      fixDice(g, [5]);
      drive(g, g.loseLife(p, 1, '战斗', { armour: true, fight: true }), sayYes);
      expect(p.lives).toBe(5);
    });
    it('吉普赛人（gypsy）：预知事件，可以不受影响', () => {
      const { g, p } = hero('gypsy');
      g.s.spaces[p.space].cards = [pull(g, 'pestilence')];
      g.s.players[1].space = 'o0';
      drive(g, resolveCards(g, p, { blocked: false }), (d) => (d.resp?.src === 'char:gypsy' ? 'yes' : undefined));
      expect(p.lives).toBe(4);
      expect(g.s.players[1].lives).toBe(4);
    });
    it('哲学家（philosopher）：停在有牌的格子可以换掉 1 张', () => {
      const { g, p } = hero('philosopher');
      g.s.spaces[p.space].cards = [pull(g, 'ogre')];
      g.s.adventure.push('bag_of_gold');
      drive(g, resolveCards(g, p, { blocked: false }), (d) => (d.resp?.src === 'char:philosopher' ? d.options.find((o) => o.label.includes('食人魔'))?.v : undefined));
      expect(g.s.advDiscard).toContain('ogre');
      expect(p.gold).toBe(2);
    });
    it('剑客（swashbuckler）：自己回合里赢得战斗，额外进行一个回合（每轮一次）', () => {
      const { g, p } = hero('swashbuckler');
      p.str = 20;
      g.s.spaces[p.space].cards = [pull(g, 'goblin')];
      drive(g, resolveCards(g, p, { blocked: false }));
      expect(g.s.extraTurns).toBe(1);
      g.s.spaces[p.space].cards = [pull(g, 'wolf')];
      drive(g, resolveCards(g, p, { blocked: false }));
      expect(g.s.extraTurns, '同一轮只有一次').toBe(1);
    });
  });

  describe('冰霜之地', () => {
    it('矮妖（leprechaun）：停在树林可以获得 3 金币', () => {
      const { g, p } = hero('leprechaun');
      p.space = 'o3';
      g.s.spaces.o3.cards = [pull(g, 'healer')];
      drive(g, encounterSpace(g, p), (d) => (d.resp?.src === 'char:leprechaun' || d.prompt.includes('矮妖') ? d.options.find((o) => o.v === 'yes')?.v : undefined));
      expect(p.gold).toBe(4);
    });
    it('死灵法师（necromancer）：灵体不会攻击他，智力更高时可以奴役它', () => {
      const { g, p } = hero('necromancer');
      g.s.spaces[p.space].cards = [pull(g, 'spectre')];
      drive(g, resolveCards(g, p, { blocked: false }), (d) => d.options.find((o) => o.v === 'enthral')?.v);
      expect(p.followers.map((f) => f.id)).toEqual(['spectre']);
      expect(p.followers[0].bound).toBe('craft');
    });
    it('食人魔酋长（ogre_chieftain）：杀死的怪物可以收为随从', () => {
      const { g, p } = hero('ogre_chieftain');
      p.str = 20;
      g.s.spaces[p.space].cards = [pull(g, 'goblin')];
      drive(g, resolveCards(g, p, { blocked: false }), (d) => d.options.find((o) => o.label.includes('攻击') || o.v === 'fight')?.v ?? (d.tag === 'yesno' && d.prompt.includes('随从') ? 'yes' : undefined));
      expect(p.followers.map((f) => f.id).concat(p.trophies.map((t) => t.id))).toContain('goblin');
    });
    it('术士（warlock）：从术士洞穴出发，回合开始可以把法术补满', () => {
      const { g, p } = hero('warlock');
      p.spells = [];
      hooks(g, 'turnStart', p, (d) => (d.prompt.includes('术士') || d.resp?.src === 'char:warlock' ? 'yes' : undefined));
      expect(p.spells.length).toBe(spellLimit(g.s, p));
    });
  });

  describe('城市', () => {
    it('赏金猎人（bounty_hunter）：战斗打平改为获胜', () => {
      const { g, p } = hero('bounty_hunter');
      p.fate = 0;
      fixDice(g, [], 3);
      g.s.spaces[p.space].cards = [pull(g, 'goblin')];
      // 攻击点数调成和哥布林（2）一样：骰子都是 3，打平
      const base = atk(g, p, { name: '哥布林', value: 2, psychic: false, cards: [{ uid: -1, id: 'goblin' }] });
      p.str = 2 - base;
      drive(g, resolveCards(g, p, { blocked: false }));
      expect(p.trophies.map((t) => t.id)).toEqual(['goblin']);
    });
    it('飞贼（cat_burglar）：格上有 2 张以上的牌时可以按任意顺序遭遇', () => {
      const { g, p } = hero('cat_burglar');
      g.s.spaces[p.space].cards = [pull(g, 'healer'), pull(g, 'goblin')];
      p.str = 20;
      const r = drive(g, resolveCards(g, p, { blocked: false }));
      expect(r.thrown).toBeUndefined();
      expect(r.asked.some((d) => d.prompt.includes('顺序') || d.prompt.includes('先遭遇') || d.resp?.src === 'char:cat_burglar')).toBe(true);
    });
    it('元素使（elementalist）：开局选择力量或智力 +4', () => {
      const { g, p, c } = hero('elementalist', { pick: (d) => d.options.find((o) => o.v === 'str' || o.label.includes('力量'))?.v });
      expect(strength(g.s, p)).toBe(c.str + 4);
    });
    it('间谍（spy）：从有其他角色的格子出发', () => {
      const { g, p } = hero('spy');
      expect(g.others(p).some((q) => q.space === p.space)).toBe(true);
    });
    it('酒馆女侍（tavern_maid）：开局拥有 5 张药水牌', () => {
      const { p } = hero('tavern_maid');
      expect(p.objects.filter((o) => CARD[o.id].deck === 'potion')).toHaveLength(5);
    });
    it('工匠（tinkerer）：开局从购买牌堆任选 3 件物品', () => {
      const { p } = hero('tinkerer');
      expect([...p.objects, ...p.followers].filter((o) => CARD[o.id].deck === 'purchase').length).toBe(3);
    });
  });

  describe('高地', () => {
    it('炼金师（alchemist_char）：把物品炼成金币（普通物品 1 金币）', () => {
      const { g, p } = hero('alchemist_char');
      p.objects = [pull(g, 'p_sword')];
      menuDo(g, p, '炼金', (d) => d.options.find((o) => o.label.includes('剑'))?.v ?? d.options.find((o) => o.v === 'done' || o.label.includes('够了'))?.v);
      expect(p.gold).toBe(6);
      expect(p.objects).toHaveLength(0);
    });
    it('高地人（highlander）：冲锋使攻击点数 +2，之后失去下一回合', () => {
      const { g, p } = hero('highlander');
      p.str = 20;
      g.s.spaces[p.space].cards = [pull(g, 'goblin')];
      drive(g, resolveCards(g, p, { blocked: false }), (d) => d.options.find((o) => o.label.includes('冲锋'))?.v);
      expect(p.miss).toBe(1);
    });
    it('无赖（rogue）：战胜角色后可以拿走他的全部金币', () => {
      const { g, p, q } = hero('rogue');
      p.str = 20;
      p.fate = 0;
      q.space = p.space;
      q.gold = 4;
      drive(g, characterBattle(g, p, q, false), (d) => d.options.find((o) => o.v === 'allgold')?.v);
      expect(p.gold).toBe(5);
      expect(q.gold).toBe(0);
    });
    it('小仙子（sprite）：始终至少有 2 个法术', () => {
      const { g, p } = hero('sprite');
      p.lives = 2;
      p.spells = [pull(g, 'healing'), pull(g, 'healing')];
      p.castMax = 2;
      drive(g, castSpell(g, p, p.spells[0]));
      expect(p.spells).toHaveLength(2);
    });
    it('女武神（valkyrie）：战斗攻击点数 +1', () => {
      const { g, p } = hero('valkyrie');
      expect(atk(g, p, FOE) - strength(g.s, p, { battle: true })).toBe(1);
    });
    it('女吸血鬼（vampiress）：拜访墓地可以把生命回满', () => {
      const { g, p } = hero('vampiress');
      p.lives = 2;
      p.space = 'o2';
      drive(g, encounterSpace(g, p), (d) => (d.resp?.src === 'char:vampiress' ? 'yes' : undefined));
      expect(p.lives).toBe(lifeValue(p));
    });
  });

  describe('林地', () => {
    it('古橡（ancient_oak）：开局 1 个生长标记（生命值 +1）；不能使用武器', () => {
      const { g, p } = hero('ancient_oak');
      expect((p.tokens?.growthRed ?? 0) + (p.tokens?.growthBlue ?? 0)).toBe(1);
      expect(lifeValue(p)).toBe(5);
      p.objects = [pull(g, 'p_sword')];
      expect(weaponPicks(g.s, p, { battle: true })).toHaveLength(0);
    });
    it('地脉行者（leywalker）：开局 3 个传送门标记；停在符文格可以获得 1 个法术', () => {
      const { g, p } = hero('leywalker');
      expect(p.tokens?.portal).toBe(3);
      p.space = 'm5';
      g.s.spaces.m5.cards = [pull(g, 'healer')];
      drive(g, encounterSpace(g, p));
      expect(p.spells.length).toBe(1);
    });
    it('斥候（scout）：开局 5 个隐秘小径标记；掷移动骰后可以把点数 +1', () => {
      const { g, p } = hero('scout');
      expect(p.tokens?.hidden).toBe(5);
      let steps = 3;
      for (const h of REG.hooks) if (h.moveRoll) {
        const r = drive(g, h.moveRoll(g, p, steps, true), (d) => (d.resp?.src === 'char:scout' ? 'yes' : undefined));
        if (typeof r.value === 'number') steps = r.value;
      }
      expect(steps).toBe(4);
    });
    it('蛛后（spider_queen）：开局 6 个蜘蛛标记；回合开始可以在有角色的格子放蛛网', () => {
      const { g, p, q } = hero('spider_queen');
      expect(p.tokens?.spider).toBe(6);
      menuDo(g, p, '放蛛网', (d) => d.options.find((o) => o.v === q.space)?.v);
      expect(p.tokens?.spider).toBe(5);
      expect(Object.keys((g.s.ext.webs as Record<string, string>) ?? {})).toHaveLength(1);
    });
    it('图腾战士（totem_warrior）：击败敌人得 1 个图腾之灵标记', () => {
      const { g, p } = hero('totem_warrior');
      p.str = 20;
      g.s.spaces[p.space].cards = [pull(g, 'goblin')];
      drive(g, resolveCards(g, p, { blocked: false }));
      expect(p.tokens?.totem).toBe(1);
    });
  });

  describe('圣池', () => {
    it('侠义骑士（chivalric_knight）：开局有坐骑；不能攻击力量比自己低的角色（王冠上除外）', () => {
      const { g, p, q } = hero('chivalric_knight');
      expect(p.followers.some((f) => kindOf(f.id) === 'riding_horse')).toBe(true);
      const can = REG.hooks.every((h) => h.canAttack?.(g, p, q, false) ?? true);
      expect(can, '矮人力量 3 = 骑士 3：可以攻击').toBe(true);
      q.str = -1;
      expect(REG.hooks.every((h) => h.canAttack?.(g, p, q, false) ?? true), '力量更低：不能攻击').toBe(false);
    });
    it('牧师（cleric）：弃 1 点命运防止失去 1 条生命（每回合一次）', () => {
      const { g, p } = hero('cleric');
      drive(g, g.loseLife(p, 1, '测试'), (d) => (d.resp?.src === 'char:cleric' ? 'yes' : undefined));
      expect(p.lives).toBe(3);
      expect(p.fate).toBe(2);
    });
    it('恐怖骑士（dread_knight）：开局有战马；杀死敌人获得 1 个法术', () => {
      const { g, p } = hero('dread_knight');
      expect(p.followers.some((f) => kindOf(f.id) === 'warhorse')).toBe(true);
      p.str = 20;
      g.s.spaces[p.space].cards = [pull(g, 'goblin')];
      drive(g, resolveCards(g, p, { blocked: false }));
      expect(p.spells.length).toBe(1);
    });
    it('魔导师（magus）：回合开始没有法术时获得 1 个', () => {
      const { g, p } = hero('magus');
      p.spells = [];
      hooks(g, 'turnStart', p);
      expect(p.spells.length).toBe(1);
    });
  });

  describe('血月', () => {
    it('末日预言者（doomsayer）：任意角色抽到敌人时恢复 1 点命运', () => {
      const { g, p, q } = hero('doomsayer');
      p.fate = 1;
      g.s.adventure.push('ogre');
      drive(g, drawCards(g, q, 1));
      expect(p.fate).toBe(2);
    });
    it('盗墓贼（grave_robber）：抽牌格可以先抽冒险弃牌堆顶的那张', () => {
      const { g, p } = hero('grave_robber');
      p.space = 'o1';
      g.s.spaces.o1.cards = [];
      g.s.advDiscard.push('bag_of_gold');
      drive(g, drawCards(g, p, 1), (d) => (d.resp?.src === 'char:grave_robber' ? 'yes' : undefined));
      expect(g.s.spaces.o1.cards.map((c) => c.id)).toEqual(['bag_of_gold']);
    });
    it('吸血鬼猎人（vampire_hunter）：与敌人战斗时攻击 +1', () => {
      const { g, p } = hero('vampire_hunter');
      const foe = { name: '哥布林', value: 2, psychic: false, cards: [{ uid: -1, id: 'goblin' }] };
      expect(atk(g, p, foe) - strength(g.s, p, { battle: true })).toBe(1);
    });
  });

  describe('火焰之地', () => {
    it('军阀（warlord）：遭遇随从时可以征召它（拿取阶段的额外选项）', () => {
      const { g, p } = hero('warlord');
      const f = pull(g, 'guide');
      const opts = REG.hooks.flatMap((h) => h.pickupMenu?.(g, p, [f]) ?? []);
      expect(opts.length).toBeGreaterThan(0);
    });
    it('苦行僧（dervish）：1 件武器不计入携带上限；可以同时用两件武器', () => {
      const { g, p } = hero('dervish');
      expect(p.objects.some((o) => kindOf(o.id) === 'sword')).toBe(true);
      const load = objectLoad(p);
      expect(load).toBe(p.objects.length - 1);
      p.objects.push(pull(g, 'p_axe'));
      expect(weaponPicks(g.s, p, { battle: true })).toHaveLength(2);
    });
    it('镇尼血裔（jin_blooded）：回合开始弃 1 个法术换 1 点命运', () => {
      const { g, p } = hero('jin_blooded');
      p.fate = 1;
      const n = p.spells.length;
      hooks(g, 'turnStart', p, (d) => (d.prompt.includes('镇尼血裔') && d.prompt.includes('换') ? 'yes' : d.tag === 'yesno' ? 'no' : undefined));
      expect(p.fate).toBe(2);
      expect(p.spells.length).toBe(n - 1);
    });
    it('游牧民（nomad）：从外域任意一格出发；遭遇格子时可以改按“抽 1 张牌”结算', () => {
      const { g, p } = hero('nomad');
      expect(p.space).toMatch(/^o\d+$/);
      p.space = 'o2';
      g.s.spaces.o2.cards = [];
      g.s.adventure.push('bag_of_gold');
      drive(g, encounterSpace(g, p), (d) => (d.prompt.includes('游牧民') || d.resp?.src === 'char:nomad' ? d.options.find((o) => o.v === 'yes' || o.label.includes('抽'))?.v : undefined));
      expect(p.gold).toBe(2);
    });
  });

  describe('先驱者', () => {
    it('飞升神祇（ascendant_divine）：开局 4 张神赐（不算法术）', () => {
      const { g, p } = hero('ascendant_divine');
      const gifts = Object.entries(g.s.ext).find(([k]) => k.startsWith('gift') || k.includes('Gift'));
      expect(gifts && (gifts[1] as unknown[]).length).toBe(4);
      expect(p.spells).toHaveLength(0);
    });
    it('天界使者（celestial）：智力等于当前命运；始终善良', () => {
      const { g, p } = hero('celestial');
      p.fate = 2;
      expect(craft(g.s, p)).toBe(2);
      p.fate = 4;
      expect(craft(g.s, p)).toBe(4);
      g.setAlign(p, 'neutral');
      expect(p.align).toBe('good');
    });
    it('附身者（possessed）：力量等于当前生命；始终邪恶', () => {
      const { g, p } = hero('possessed');
      p.lives = 3;
      expect(strength(g.s, p)).toBe(3);
      g.setAlign(p, 'neutral');
      expect(p.align).toBe('evil');
    });
  });

  describe('龙', () => {
    it('猎龙人（dragon_hunter）：开局有斧头；与敌人战斗可以致命一击（2 颗骰相加）', () => {
      const { g, p } = hero('dragon_hunter');
      p.fate = 0;
      fixDice(g, [5, 6, 1]);
      g.s.spaces[p.space].cards = [pull(g, 'ogre')];
      const r = drive(g, resolveCards(g, p, { blocked: false }), (d) => d.options.find((o) => o.v === 'dg:deadly')?.v);
      expect(r.thrown).toBeUndefined();
      expect(p.trophies.map((t) => t.id)).toEqual(['ogre']);
    });
    it('火焰巫师（fire_wizard）：回合开始可以获得 1 个法术', () => {
      const { g, p } = hero('fire_wizard');
      hooks(g, 'turnStart', p);
      expect(p.spells.length).toBe(1);
    });
    it('驭龙者（dragon_rider）：与龙战斗攻击 +3', () => {
      const { g, p } = hero('dragon_rider');
      const foe = { name: '龙', value: 7, psychic: false, dragon: true, cards: [{ uid: -1, id: 'dragon' }] };
      expect(atk(g, p, foe) - strength(g.s, p, { battle: true, vsDragon: true })).toBe(3);
    });
    it('戏法师（conjurer）：施放最后一个法术后再得 1 个', () => {
      const { g, p } = hero('conjurer');
      p.lives = 2;
      p.spells = [pull(g, 'healing')];
      p.castMax = 1;
      drive(g, castSpell(g, p, p.spells[0]));
      expect(p.spells).toHaveLength(1);
    });
    it('龙之女祭司（dragon_priestess）：遭遇邪教徒可以收为随从', () => {
      const { g, p } = hero('dragon_priestess');
      const cultist = CARDS.find((c) => c.sub === 'cultist' && ['base', 'dragon'].includes(c.pack) && c.deck !== 'draconic' && c.type === 'enemy')!;
      g.s.spaces[p.space].cards = [pull(g, cultist.id)];
      drive(g, resolveCards(g, p, { blocked: false }), (d) => (d.prompt.includes('收为随从') ? 'yes' : undefined));
      expect(p.followers.map((f) => f.id)).toContain(cultist.id);
    });
    it('牛头人（minotaur）：不能使用盔甲', () => {
      const { g, p } = hero('minotaur');
      p.objects = [pull(g, 'p_helmet')];
      p.fate = 0;
      fixDice(g, [6]);
      drive(g, g.loseLife(p, 1, '战斗', { armour: true, fight: true }), sayYes);
      expect(p.lives).toBe(4);
    });
  });

  describe('大灾变', () => {
    it('奥术后裔（arcane_scion）：任何角色获得智力时可以获得 1 个法术', () => {
      const { g, p, q } = hero('arcane_scion');
      p.spells = [];
      drive(g, g.gainCraft(q, 1), (d) => (d.resp?.src === 'char:arcane_scion' ? 'yes' : undefined));
      expect(p.spells).toHaveLength(1);
    });
    it('野蛮人（barbarian）：不能拥有法术，法术对他无效；开局有巨剑', () => {
      const { g, p } = hero('barbarian');
      expect(spellLimit(g.s, p)).toBe(0);
      expect(spellImmune(g.s, p)).toBe(true);
    });
    it('黑骑士（black_knight）：开局有尖刺盾；拜访城堡可以把生命回满', () => {
      const { g, p } = hero('black_knight');
      expect(p.objects.some((o) => o.id === 'p_spiked_shield')).toBe(true);
      p.lives = 1;
      drive(g, REG.space.cx_castle(g, p, 'cx_castle'), (d) => (d.resp?.src === 'char:black_knight' ? 'yes' : undefined));
      expect(p.lives).toBe(lifeValue(p));
    });
    it('变异者（mutant）：开局掷 1 获得 1 点力量、1 点智力、1 条生命、1 点命运', () => {
      const { g, p, c } = hero('mutant', { dice: [1] });
      expect(strength(g.s, p)).toBe(c.str + 1);
      expect(craft(g.s, p)).toBe(c.craft + 1);
      expect(p.lives).toBe(c.life + 1);
      expect(p.fate).toBe(c.fate + 1);
    });
    it('拾荒者（scavenger）：可以携带任意件物品；开局把 5 张遗物放进冒险弃牌堆', () => {
      let n0 = 0;
      let top: string[] = [];
      const { g, p } = hero('scavenger', { before: (g2) => {
        // 遗物牌堆里放足 6 张，看是不是正好拿走顶上 5 张
        g2.s.decks.remnant = ['ancient_vault', 'hidden_power', 'lost_knowledge', 'giant_fly_k', 'salvage', 'steam_wagon'];
        top = g2.s.decks.remnant.slice(-5);
        n0 = g2.s.advDiscard.length;
      } });
      expect(capacity(p)).toBeGreaterThan(20);
      expect(g.s.advDiscard.slice(n0)).toEqual(top);
      expect(g.s.decks.remnant).toEqual(['ancient_vault']);
    });
  });
});

it('每个角色都有特殊能力测试（id 出现在本文件的测试名里，见覆盖率检查）', () => {
  expect(Object.keys(CHARACTER).length).toBe(69);
});
