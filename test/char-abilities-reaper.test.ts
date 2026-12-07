// 收割者 4 名角色：逐条能力的行为测试（（id#下标）对应 abilities 条目）
import { describe, expect, it } from 'vitest';
import { REG, asked, countDice, decisionOf, drive, fixDice, hero, meet, offered, ok, opt, pull, resp } from './helpers/abilitykit';
import { characterBattle, encounterCharacter } from '../src/engine/combat';
import { pray } from '../src/engine/encounter';
import { viewFor } from '../src/engine/view';

describe('黑暗教徒', () => {
  it('攻击角色时可以选灵能战斗（dark_cultist#0）', () => {
    const { g, p, q } = hero('dark_cultist');
    q.space = p.space;
    const r = ok(drive(g, encounterCharacter(g, p, q), opt('battle')));
    expect(r.asked[0].options.some((o) => o.v === 'psychic')).toBe(true);
  });
  it('杀死敌人后掷骰拿黑暗馈赠（掷 4：力量 +1）；击败善良角色并夺命时点数 +1（4 → 5：智力 +1）（dark_cultist#1）', () => {
    const { g, p, q } = hero('dark_cultist');
    p.str = 20;
    p.fate = 0;
    fixDice(g, [], 4);
    meet(g, p, ['goblin'], opt('roll'));
    expect(p.str).toBe(21);
    q.space = p.space;
    q.align = 'good';
    q.fate = 0;
    const craft0 = p.craft;
    ok(drive(g, characterBattle(g, p, q, false), opt('life')));
    expect(q.lives).toBe(4);
    expect(p.craft).toBe(craft0 + 1);
  });
  it('始终邪恶，改变阵营的效果无效（dark_cultist#2）', () => {
    const { g, p } = hero('dark_cultist');
    expect(g.setAlign(p, 'good')).toBe(false);
    expect(p.align).toBe('evil');
  });
});

describe('骑士', () => {
  it('开局有一把剑和一副盔甲（knight#0）', () => {
    const { p } = hero('knight');
    expect(p.objects.map((o) => o.id).sort()).toEqual(['p_armour', 'p_sword']);
  });
  it('祈祷掷骰后可以加 0–2（礼拜堂掷 4 加 2 → 6：获得法术）（knight#1）', () => {
    const { g, p } = hero('knight');
    p.fate = 0;
    fixDice(g, [4]);
    const r = ok(drive(g, pray(g, p, 'chapel'), resp('char:knight', '2')));
    expect(asked(r, '骑士可以加 0–2')).toBe(true);
    expect(p.spells).toHaveLength(1);
  });
  it('始终善良（knight#2）', () => {
    const { g, p } = hero('knight');
    expect(g.setAlign(p, 'evil')).toBe(false);
    expect(p.align).toBe('good');
  });
  it('不能攻击善良角色，谕令王冠上除外（knight#3）', () => {
    const { g, p, q } = hero('knight');
    q.space = p.space;
    q.align = 'good';
    q.gold = 0;
    const r = drive(g, encounterCharacter(g, p, q));
    expect(r.asked.some((d) => d.tag === 'pvp' && d.options.some((o) => o.v === 'battle'))).toBe(false);
    p.space = q.space = 'crown';
    const r2 = drive(g, encounterCharacter(g, p, q), opt('roll'));
    expect(r2.asked[0].options.some((o) => o.v === 'battle')).toBe(true);
  });
});

describe('商人', () => {
  it('开局 5 金币（merchant#0）', () => {
    expect(hero('merchant').p.gold).toBe(5);
  });
  it('付 1 金币回避龙类和怪物类敌人；动物不行（merchant#1）', () => {
    const { g, p } = hero('merchant');
    for (const id of ['dragon', 'ogre']) {
      const r = meet(g, p, [id], opt('pay'));
      expect(offered(r, 'pay'), id).toBe(true);
    }
    expect(p.gold).toBe(3);
    expect(p.lives).toBe(4);
    p.str = 20;
    const r = meet(g, p, ['wolf']);
    expect(offered(r, 'pay'), '恶狼是动物').toBe(false);
  });
  it('可以和同格角色交换物品（含魔法物品）（merchant#2）', () => {
    const { g, p, q } = hero('merchant');
    q.space = p.space;
    const mine = pull(g, 'p_helmet');
    const theirs = pull(g, 'ring');
    p.objects = [mine];
    q.objects = [theirs];
    ok(drive(g, encounterCharacter(g, p, q), (d) => (d.tag === 'pvp' ? 'trade' : d.tag === 'target' ? d.options[0].v : undefined)));
    expect(p.objects).toEqual([theirs]);
    expect(q.objects).toEqual([mine]);
  });
});

describe('贤者', () => {
  it('开局 1 个法术（sage#0）', () => {
    expect(hero('sage').p.spells).toHaveLength(1);
  });
  it('回合开始没有法术时获得 1 个（sage#1）', () => {
    const { g, p } = hero('sage');
    p.spells = [];
    for (const h of REG.hooks) if (h.turnStart) ok(drive(g, h.turnStart(g, p)));
    expect(p.spells).toHaveLength(1);
  });
  it('始终能看到冒险牌堆和法术牌堆顶的牌，别人看不到（sage#2）', () => {
    const { g } = hero('sage');
    const v = viewFor(g, 0) as { peek?: { adventure?: string; spell?: string } };
    expect(v.peek).toEqual({ adventure: g.s.adventure.at(-1), spell: g.s.spellDeck.at(-1) });
    expect((viewFor(g, 1) as { peek?: unknown }).peek).toBeUndefined();
  });
  it('掷移动骰后可以无视结果重掷一次，必须接受第二次（sage#3）', () => {
    const { g, p } = hero('sage');
    const dice = countDice(g, [5]);
    let steps = 1;
    for (const h of REG.hooks) if (h.moveRoll) {
      const r = ok(drive(g, h.moveRoll(g, p, steps, true), resp('char:sage')));
      if (typeof r.value === 'number') steps = r.value;
    }
    expect(steps).toBe(5);
    expect(dice.n).toBe(1);
    // 第二次（重掷后的 moveRoll）不再问
    const r2 = ok(drive(g, REG.hooks.find((h) => h.moveRoll && h.turnStart && h.afterVictory)!.moveRoll!(g, p, 2, false)));
    expect(decisionOf(r2, '贤者')).toBeUndefined();
  });
});
