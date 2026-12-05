// 按扩展跑的通用逐张测试：冒险类牌逐张遭遇、法术逐张施放、物品 / 随从逐张拿到手并找机会使用、带固定加成的牌核对数值、
// 普通敌人按卡面力量 / 技巧核对胜负。各扩展的测试文件调用 packSuite(pack)，再补上按文字规则的定向断言。
import { describe, expect, it } from 'vitest';
import type { CardDef } from '../../src/data';
import { craft, strength } from '../../src/engine/stats';
import { attackBase, hookBonus } from '../../src/engine/combat';
import type { Game } from '../../src/engine/game';
import type { Player } from '../../src/engine/types';
import { CARD, CARDS, DECK_REGION, REG, encounterCard, expectConserved, expectSane, fixDice, pull, table, packsFor, type EncounterRun } from './cardkit';
import { castSpellCard, useItemCard } from './spellkit';

/** 走遭遇流程的牌堆（冒险牌，以及各扩展里和冒险牌一样抽到格子上遭遇的牌堆） */
export const ENCOUNTER_DECKS = ['adventure', 'dungeon', 'city', 'highland', 'woodland', 'harbinger', 'varthrax', 'cadorus', 'grilipus', 'nether', 'bridge', 'tunnel'];
/** 拿到手使用的牌堆（购买牌、商店牌、宝藏、圣物、护符、阵营卡、通缉令） */
export const ITEM_DECKS = ['purchase', 'armoury', 'pet', 'emporium', 'potion', 'stables', 'treasure', 'relic', 'talisman', 'wanted'];

export const encounterCards = (pack: string) => CARDS.filter((c) => c.pack === pack && ENCOUNTER_DECKS.includes(c.deck));
export const spellCards = (pack: string) => CARDS.filter((c) => c.pack === pack && c.deck === 'spell');
/** 拿到手的牌：商店 / 购买类牌堆的全部，加上冒险类牌堆里的物品、魔法物品、随从 */
export const itemCards = (pack: string) => CARDS.filter((c) => c.pack === pack && (ITEM_DECKS.includes(c.deck) || (ENCOUNTER_DECKS.includes(c.deck) && ['object', 'magic', 'follower'].includes(c.type))));
/** 只有力量或技巧、没有特殊规则的敌人：可以按卡面数值核对胜负 */
export const plainEnemies = (pack: string) => encounterCards(pack).filter((c) => c.type === 'enemy' && !REG.enemy[c.id] && (c.str === undefined) !== (c.craft === undefined) && !c.either && PLAIN_TEXT.test(c.text) && !/若|如果|掷|必须|可以|支付|不能|只能|翻开|抽到|弃|☀|☾|☼/.test(c.text));
const PLAIN_TEXT = /^([^。]{0,60}。)?(它|他|她|它们|他们)会留在这里，直到被(杀死|击败)。$/;

/** 被击败的敌人不进战利品的理由（卡面文字里得有） */
const NOT_TROPHY = /不能(作为|当作|留作)战利品|而不是(把|将)?(它|她|他|此牌)?(作为|当作)战利品|不把(它|她|他)作为战利品，而是|不能保留/;
/** 必胜的角色遭遇后敌人没进战利品时，卡面上得有能解释的规则 */
const STAY_REASON = /平局|再生|回避|逃|支付|金币|不能遭遇|自动落败|战利品|随从|放到|移到|出现在|作祟|翻开时|除非|技巧值|相同|而不是/;
/** 物品 / 随从没被拿走（或拿到手又没了）时，卡面上得有能解释的规则 */
const KEEP_REASON = /金币|只有|不能持有|才(会|能)|必须|不能拿/;

export interface PackSuiteOpts {
  /** 这些牌的通用遭遇另有专门的定向测试（通用测试仍跑，但不断言去向） */
  looseEncounter?: string[];
  /** 通用施放时机里放不出去的法术：在本文件的定向测试里另行施放 */
  reactiveSpells?: string[];
}

/** 0 号座位遭遇后，按牌的类型断言去向 */
function expectWhere(e: EncounterRun, def: CardDef) {
  const at = e.at;
  const why = `${def.name}（${def.id}）最后在 ${at}`;
  switch (def.type) {
    case 'event':
      // 事件结算完就弃掉（个别事件会留在扩展状态里计时）
      expect(at === 'gone' || at === 'ext' || at.startsWith('followers'), why).toBe(true);
      break;
    case 'enemy':
      // “可以……而不是作为战利品”是可选的，不算
      if (at.startsWith('trophies')) expect(NOT_TROPHY.test(def.text) && !/可以[^。]*(而不是|不把)/.test(def.text), `${why}：卡面说不能当战利品`).toBe(false);
      else expect(STAY_REASON.test(def.text), `${why}：必胜却没成为战利品，卡面上没有理由`).toBe(true);
      break;
    case 'object':
    case 'magic':
      if (!at.startsWith('objects')) expect(KEEP_REASON.test(def.text), `${why}：物品没被拿走，卡面上没有理由`).toBe(true);
      break;
    case 'follower':
      if (!at.startsWith('followers')) expect(KEEP_REASON.test(def.text), `${why}：随从没跟上，卡面上没有理由`).toBe(true);
      break;
    case 'stranger':
    case 'place':
      // 陌生人 / 地点留在格上，或按卡面离开（弃掉、移到别处）
      expect(at === 'gone' || at.startsWith('space'), why).toBe(true);
      break;
  }
}

function expectClean(e: { r?: { thrown?: unknown }; thrown?: unknown; before: Record<string, number>; after: Record<string, number>; g: Game }, what: string) {
  const thrown = e.r ? e.r.thrown : e.thrown;
  if (thrown) throw thrown;
  expectConserved(e.before, e.after, what);
  expectSane(e.g, what);
}

/** 给 0 号座位一身家当（金币、命运、物品、随从、法术），让“失去 / 弃掉 / 交出”类效果有东西可拿 */
export function rich(g: Game, p: Player) {
  p.gold = 4;
  p.fate = 2;
  p.craft = 1;
  p.objects = [pull(g, 'p_sword'), pull(g, 'p_helmet')];
  p.followers = [pull(g, 'guide')];
  p.spells = [pull(g, 'healing')];
  p.trophies = [pull(g, 'goblin')];
}

export function packSuite(pack: string, opts: PackSuiteOpts = {}) {
  const enc = encounterCards(pack);
  if (enc.length) describe('冒险类牌逐张遭遇（必胜 / 善良带家当 / 邪恶只剩 1 条命）', () => {
    for (const def of enc) it(`${def.name}（${def.id}）`, () => {
      const a = encounterCard(def.id, { strong: true });
      expectClean(a, `${def.id} 必胜`);
      expect(a.r.steps, '步数').toBeLessThan(300);
      if (!opts.looseEncounter?.includes(def.id)) expectWhere(a, def);
      const b = encounterCard(def.id, { setup: (g, p) => { p.align = 'good'; rich(g, p); } });
      expectClean(b, `${def.id} 善良带家当`);
      const c = encounterCard(def.id, { setup: (g, p) => { p.align = 'evil'; p.lives = 1; p.fate = 0; } });
      expectClean(c, `${def.id} 邪恶只剩 1 条命`);
    });
  });

  const plain = plainEnemies(pack);
  if (plain.length) describe('普通敌人：按卡面数值定胜负（双方骰子相同）', () => {
    for (const def of plain) it(`${def.name}（${def.id}）${def.str !== undefined ? `力量 ${def.str}` : `技巧 ${def.craft}`}`, () => {
      const psychic = def.str === undefined;
      const val = (def.str ?? def.craft)!;
      // 攻击点数 = 敌人数值 + 1：赢，成为战利品
      // 角色的攻击点数（含扩展的地形加减，如鼠后巢穴里打老鼠 -1）调成 敌人攻击点数 + delta；血月：白天生物 -1、夜晚 +1
      const tune = (g: Game, p: Player, delta: number) => {
        p.fate = 0;
        const foe = { name: def.name, value: val, psychic, cards: [{ uid: -1, id: def.id }] };
        const now = attackBase(g, p, psychic, {}, foe) + hookBonus(g, p, psychic, foe);
        const them = val + (g.s.options.packs.includes('blood_moon') ? (g.s.ext.night ? 1 : -1) : 0);
        if (psychic) p.craft += them + delta - now;
        else p.str += them + delta - now;
        fixDice(g, [], 3);
      };
      const win = encounterCard(def.id, { setup: (g, p) => tune(g, p, 1) });
      expectClean(win, `${def.id} 赢`);
      expect(win.at, '赢了成为战利品').toMatch(/^trophies:0/);
      expect(win.p.lives).toBe(win.was.lives);
      // 数值相同：平手，敌人留在格上、不掉命
      const tie = encounterCard(def.id, { setup: (g, p) => tune(g, p, 0) });
      expectClean(tie, `${def.id} 平`);
      expect(tie.at, '平手留在格上').toBe(`space:${tie.space}`);
      expect(tie.p.lives).toBe(tie.was.lives);
      // 比敌人低 1：输，失去 1 条生命
      const lose = encounterCard(def.id, { setup: (g, p) => tune(g, p, -1) });
      expectClean(lose, `${def.id} 输`);
      expect(lose.at, '输了敌人留在格上').toBe(`space:${lose.space}`);
      expect(lose.p.lives, '输了失去 1 条生命').toBe(lose.was.lives - 1);
    });
  });

  const spells = spellCards(pack);
  if (spells.length) describe('法术逐张施放', () => {
    for (const def of spells) {
      if (opts.reactiveSpells?.includes(def.id)) continue;
      it(`${def.name}（${def.id}）：${def.when}`, () => {
        const e = castSpellCard(def.id);
        expectClean(e, def.id);
        expect(e.how, '找到了施放时机').not.toBe('none');
        // 施放后离开手里（进弃牌堆、留在版图上计时、被别人拿走……）
        expect(e.at).not.toBe('spells:0');
      });
    }
  });

  const items = itemCards(pack);
  if (items.length) describe('物品 / 随从逐张拿到手并找机会使用', () => {
    for (const def of items) it(`${def.name}（${def.id}）`, () => {
      const e = useItemCard(def.id);
      expectClean(e, def.id);
      const own = def.type === 'follower' ? 'followers' : 'objects';
      if (!e.got.startsWith(own)) expect(KEEP_REASON.test(def.text), `${def.id} 拿到后在 ${e.got}，卡面上没有理由`).toBe(true);
    });
  });

  const modded = items.filter((c) => c.mods && (c.mods.str || c.mods.craft || c.mods.battle || c.mods.psychic || c.mods.capacity));
  if (modded.length) describe('固定加成：拿到手后属性按卡面变化', () => {
    for (const def of modded) it(`${def.name}（${def.id}）`, () => {
      const g = table(packsFor(def.pack, def.needsBoard ? [def.needsBoard] : []));
      const p = g.s.players[0];
      const m = def.mods!;
      const stat = () => ({ str: strength(g.s, p), craft: craft(g.s, p), battle: strength(g.s, p, { battle: true }), psychic: craft(g.s, p, { psychic: true }) });
      const was = stat();
      const c = pull(g, def.id);
      if (def.type === 'follower') p.followers.push(c);
      else p.objects.push(c);
      const now = stat();
      expect(now.str - was.str, '力量').toBe(m.str ?? 0);
      expect(now.craft - was.craft, '技巧').toBe(m.craft ?? 0);
      expect(now.battle - was.battle, '战斗力量').toBe((m.str ?? 0) + (m.battle ?? 0));
      expect(now.psychic - was.psychic, '灵能战斗技巧').toBe((m.craft ?? 0) + (m.psychic ?? 0));
    });
  });
}

export { CARD, DECK_REGION };
