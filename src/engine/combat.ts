// 战斗与灵能战斗：角色对生物、角色对角色。
import { CARD, SPACE } from '../data';
import { EndTurn, type Game, type Gen, afterFateReroll, canCastNow, castSpell, cardName, cardWorth, counterWindow, fateRerollGate, lifeStakes, rerollStakes } from './game';
import {
  alive, darkFate, lightFate, spendDark, canEvadeIn, canOwn, charDef, protectedObj, craft, craftParts, craftValue, hasFol, hasObj, isChar, kindOf, magicUsable, regionOf, spaceAt, spellImmune, strength, strengthParts, weaponBonus, type StatPart,
  takeWord,
} from './stats';
import type { CardInst, FightInfo, FightPart, OddsInfo, Option, Player } from './types';
import { REG, type EnemyRule } from './registry';
import { anyTimeDo, anyTimeMenu } from './anytime';
import { markVisit, questCheck } from './encounter';
import { noteFight } from './tally';
import { brief, fightOddsIn, oddsInfo, rerollOddsIn, rerollPvpOdds, type PrepState, type RerollSpot } from './odds';

export interface Foe {
  name: string;
  /** 生物的力量（战斗）或智力（灵能战斗） */
  value: number;
  psychic: boolean;
  /** 来自冒险牌的敌人（可作战利品；吟游诗人 / 食尸鬼能力用） */
  cards?: CardInst[];
  dragon?: boolean;
  spirit?: boolean;
  /** 来自注册表的敌人特殊规则 */
  rule?: EnemyRule;
  /** 内域生物：不能回避，也不受法术影响 */
  inner?: boolean;
  /** 形象（界面用）：不是冒险牌的对手（哨兵、坑魔、结局 Boss……）画在 figures/<id>；没画好时依次借用同名的卡牌 / 角色插画。多个候选用“|”隔开 */
  art?: string;
}

export interface FightCtx {
  /** 符文：生物攻击骰 +2 */
  runes?: boolean;
  /** 诅咒林地：物品加成不算、不能用魔法物品和法术 */
  glade?: boolean;
  /** 大灾变的诅咒林地：随从也不能用（加成不算、不能派上场） */
  gladeFollowers?: boolean;
  /** 不能回避（内域等） */
  noEvade?: boolean;
  /** 只计魔法武器（石魔像） */
  magicWeaponsOnly?: boolean;
  /** 只能由角色本人战斗：不能用召唤物代打（黑暗领主） */
  noProxy?: boolean;
}

export type FightResult = 'win' | 'lose' | 'tie' | 'evade';

interface Prep {
  extra: number;
  assassinate: boolean;
  /** 本场用掉的复活随从 */
  used: CardInst[];
  /** 法术直接决定了结果（火球） */
  result?: FightResult;
  /** 召唤物代打：用它的数值 */
  proxy?: number;
  /** 忠犬代打（输了就死） */
  hound?: boolean;
  /** 本场已用过龙焰魔杖 */
  wand?: boolean;
  /** 冰冻：对手不能掷攻击骰 */
  freeze?: boolean;
  /** 本场已启动过远古神器 */
  artefact?: boolean;
  /** 幸运符：攻击骰固定点数 */
  fixedRoll?: number;
  /** 扩展的战斗前行动用过的标记（弓、连枷……） */
  tags: string[];
  /** 代打的随从（佣兵剑客）：输了就死 */
  proxyCard?: CardInst;
  /** extra 的逐项来源（战斗明细，只给界面看） */
  why: StatPart[];
}

/** 重掷攻击骰的询问上挂“重掷后”的胜率（纯计算） */
function rerollInfo(g: Game, p: Player, foe: Foe, spot: RerollSpot): { odds?: OddsInfo } {
  const r = rerollOddsIn(g, p.seat, foe, spot);
  return r ? { odds: oddsInfo(r.after, 'reroll', r.now) } : {};
}

/** 准备进度（算胜率用） */
const prepState = (x: Prep): PrepState => ({ extra: x.extra, assassinate: x.assassinate, freeze: x.freeze, fixedRoll: x.fixedRoll, proxy: x.proxy, tags: x.tags });

/** 战斗前准备里的加成：记进 extra，同时记下来源 */
function addExtra(prep: Prep, n: number, src: string, card?: string) {
  prep.extra += n;
  if (n) prep.why.push(card ? { src, n, card } : { src, n });
}

/** 这个法术不能对此目标施放（鞭风者） */
const spellBlocked = (g: Game, id: string, t: Foe | Player | CardInst) => REG.hooks.some((h) => h.spellBlocked?.(g, id, t));

/** 角色即将掷攻击骰（厄运术）：返回强制的点数 */
function* forcedRoll(g: Game, p: Player, rate: (dice: number[]) => number): Gen<number | undefined> {
  for (const h of REG.hooks) if (h.beforeRoll) {
    const r = yield* h.beforeRoll(g, p, 1, '攻击骰', rate);
    if (r !== undefined) return r;
  }
  return undefined;
}

/** 战斗前的准备：施放心灵冲击、喝力量药水、付钱给雇佣兵、派出复活 / 魅惑的随从、暗杀 */
function* prepare(g: Game, p: Player, psychic: boolean, ctx: FightCtx, vsName: string, canAssassinate: boolean, start: Option[] = [], vs?: Foe | Player, other?: Prep): Gen<Prep | 'evade' | 'auto'> {
  const s = g.s;
  const prep: Prep = { extra: 0, assassinate: false, used: [], tags: [], why: [] };
  let charmedUsed = false;
  // 敌人禁止使用的东西（克雷尔：物品；布卡：随从；波尔杜、龙亡灵：法术）；大灾变的诅咒林地上随从也不能用
  const rr0 = vs && !('seat' in vs) ? vs.rule : undefined;
  const rr: EnemyRule | undefined = ctx.gladeFollowers ? { ...rr0, noFollowers: true } : rr0;
  const noObj = !!rr?.noObjects;
  const noFol = !!rr?.noFollowers;
  // 吟游诗人：自动派出最强的一只魅惑动物
  if (!psychic && isChar(p, 'minstrel') && !noFol) {
    const best = p.followers.filter((f) => f.charmed).sort((a, b) => (CARD[b.id].str ?? 0) - (CARD[a.id].str ?? 0))[0];
    if (best) {
      addExtra(prep, CARD[best.id].str ?? 0, `魅惑的${cardName(best.id)}`, best.id);
      charmedUsed = true;
      g.log(`魅惑的${cardName(best.id)}与 ${p.name} 并肩作战（+${CARD[best.id].str}）`, { seat: p.seat });
    }
  }
  const options = [...start];
  // 对手是法术对其无效的角色（护身符、咒缚护符）：作用于对手的战斗法术不能用
  const immuneFoe = !!vs && 'seat' in vs && spellImmune(s, vs);
  for (;;) {
    // 开打的胜率（按目前已经生效的准备算；纯计算，不碰状态和随机数）
    const od = vs ? fightOddsIn(g, p.seat, vs, psychic, 'seat' in vs ? { prep: prepState(prep), theirPrep: other && prepState(other), defender: !!other } : { ctx, prep: prepState(prep) }) : null;
    const hint = od ? `你 ${od.mine}+骰 对 ${vsName} ${od.theirs}${od.noFoeRoll ? '（不掷骰）' : '+骰'}` : undefined;
    const opts: Option[] = [...options, { v: 'roll', label: '开打（掷攻击骰）', hint, rate: 0.5, ...(od ? { odds: brief(od) } : {}) }];
    const castOk = canCastNow(g, p) && !ctx.glade && !rr?.noSpells;
    if (!psychic) {
      if (castOk) for (const c of g.castables(p).filter((x) => x.id === 'psionic_blast')) {
        opts.push({ v: 'psionic:' + c.uid, label: `施放【灵能冲击】（力量 +${craftValue(p)}）`, rate: 0.2 });
        break;
      }
      if (hasObj(p, 'potion_of_strength') && magicUsable(s, ctx, p) && p.potion === 0 && !noObj) opts.push({ v: 'potion', label: '喝下力量药水（本回合力量 +2）', rate: 0.1 });
      if (hasFol(p, 'mercenary') && p.gold >= 1 && p.mercTurn !== s.turn && !noFol) opts.push({ v: 'merc', label: '付 1 金币让雇佣兵参战（+3）', rate: 0.1 });
      if (!prep.used.some((x) => x.raised) && !noFol) for (const f of p.followers.filter((x) => x.raised)) opts.push({ v: 'raised:' + f.uid, label: `派出${cardName(f.id)}助战（+${CARD[f.id].str}，战后离去）`, rate: 0 });
    }
    // 奴役 / 收服的随从：同一场可以全部派上，战后离去
    const bound = noFol ? [] : p.followers.filter((x) => x.bound === (psychic ? 'craft' : 'str') && !prep.used.includes(x));
    if (bound.length) opts.push({ v: 'bound', label: `派出${bound.map((x) => cardName(x.id)).join('、')}助战（+${bound.reduce((a, x) => a + (CARD[x.id].str ?? CARD[x.id].craft ?? 0), 0)}）`, rate: 0.1 });
    // 冻结：对手不能掷攻击骰
    if (castOk && vs && !prep.freeze && g.castable(p, 'freeze') && !spellBlocked(g, 'freeze', vs) && !immuneFoe) opts.push({ v: 'freeze', label: '施放【冰冻】：对手不能掷攻击骰', rate: 0.3 });
    // 忠犬代你作战；龙焰魔杖
    const proxyFol = p.followers.find((f) => f.id === 'faithful_hound' || f.id === 'champion');
    if (!psychic && proxyFol && !ctx.noProxy && prep.proxy === undefined && !noFol) opts.push({ v: 'hound', label: `让${cardName(proxyFol.id)}替你作战（力量 3）`, rate: -0.1 });
    // 远古神器：战前掷骰赌一把
    if (vs && !prep.artefact && hasObj(p, 'ancient_artefact') && magicUsable(s, ctx, p) && !noObj) opts.push({ v: 'artefact', label: '启动远古神器（掷 1 颗骰：1 爆炸并失去 1 条生命，2 爆炸，5 攻击 +1，6 攻击 +3）', rate: 0 });
    // 幸运符：攻击骰直接取 6
    if (!prep.fixedRoll && p.objects.some((o) => kindOf(o.id) === 'lucky_charm') && !noObj) opts.push({ v: 'charm', label: '弃掉幸运符，攻击骰直接取 6', rate: 0.1 });
    // 龙焰魔杖：只在战斗（不是灵能战斗）前用，和对方的力量比
    if (vs && !psychic && hasObj(p, 'wand_of_dragonfire') && magicUsable(s, ctx, p) && !prep.wand && !noObj) opts.push({ v: 'wand', label: `使用龙焰魔杖（1 骰 + 智力 ${craft(s, p)}）`, rate: 0.4 });
    // 灯神寄存的战斗法术
    if (vs && prep.proxy === undefined && !ctx.glade && s.destroyMagic === null && !noFol && !rr?.noSpells) for (const f of p.followers.filter((x) => x.id === 'genie' && x.held?.length)) {
      for (const id of new Set(f.held)) {
        const def = REG.spell[id];
        const ok = id === 'psionic_blast' ? !psychic : !!def?.when.includes('battle') && (!def.usable || def.usable(g, p, vs)) && !(ctx.noProxy && def.proxy) && !spellBlocked(g, id, vs) && !(def.target && immuneFoe) && !(def.psychicOnly && !psychic);
        if (ok) opts.push({ v: `gspell:${f.uid}:${id}`, label: `让灯神施放【${cardName(id)}】`, rate: def?.rate ?? 0.2 });
      }
    }
    // 扩展包的战斗法术（火球、召唤、利刃术……）
    if (castOk && vs && prep.proxy === undefined) {
      const seen = new Set<string>();
      for (const c of g.castables(p)) {
        const def = REG.spell[c.id];
        if (!def?.when.includes('battle') || seen.has(c.id) || (ctx.noProxy && def.proxy)) continue;
        if ((def.usable && !def.usable(g, p, vs)) || spellBlocked(g, c.id, vs) || (def.target && immuneFoe) || (def.psychicOnly && !psychic)) continue;
        seen.add(c.id);
        opts.push({ v: 'bspell:' + c.uid, label: `施放【${cardName(c.id)}】`, rate: def.rate ?? 0 });
      }
    }
    // 扩展的战斗前选项：对手禁止使用的东西（克雷尔：物品；布卡：随从；波尔杜：法术；龙亡灵：武器、法术）去掉
    for (const h of REG.hooks) if (h.fightMenu) opts.push(...h.fightMenu(g, p, psychic, vs, prep.tags, ctx).filter((o) => !banned(rr, o.uses)));
    // “随时”类的牌（祝福、药剂、毁灭之杖……）：战斗前也能用；诅咒林地上不能用物品、随从、法术
    opts.push(...anyTimeMenu(g, p, { at: 'battle', psychic, vs }).filter((o) => !banned(rr, o.uses) && !(ctx.glade && o.uses !== 'follower')));
    if (canAssassinate && isChar(p, 'assassin') && p.space !== 'crown') opts.push({ v: 'assassinate', label: prep.assassinate ? '取消暗杀' : '暗杀（对方不掷骰）', rate: prep.assassinate ? -1 : 0.6 });
    const v = yield* g.ask(p.seat, 'fight', `和${vsName}${psychic ? '灵能战斗' : '战斗'}`, opts, od ? { odds: oddsInfo(od) } : {});
    if (v === 'roll') break;
    if (v.startsWith('any:')) {
      yield* anyTimeDo(g, p, v, { at: 'battle', psychic, vs });
      continue;
    }
    let mod = null;
    for (const h of REG.hooks) if (!mod && h.fightAction) mod = yield* h.fightAction(g, p, v, psychic, vs, prep.tags);
    if (mod) {
      if (mod.evade) return 'evade';
      addExtra(prep, mod.extra ?? 0, (opts.find((o) => o.v === v)?.label ?? '战斗前行动').replace(/（.*$/, ''));
      if (mod.fixedRoll) prep.fixedRoll = mod.fixedRoll;
      if (mod.proxy !== undefined) {
        prep.proxy = mod.proxy + (mod.proxyCard ? proxyBonus(g, p, mod.proxyCard, psychic) : 0);
        prep.proxyCard = mod.proxyCard;
      }
      if (mod.result) {
        prep.result = mod.result;
        break;
      }
      continue;
    }
    if (v === 'evade' || v.startsWith('evade:')) {
      if (v === 'evade:invis' || v === 'evade:immob' || v === 'evade:cloak') {
        const id = v === 'evade:invis' ? 'invisibility' : v === 'evade:cloak' ? 'cloak_of_shadows' : 'immobility';
        // 法术可能已经被战前别的行动弃掉了（地脉行者弃法术改用智力）：选项作废
        const c = g.castable(p, id);
        if (!c || !(yield* castSpell(g, p, c))) {
          options.splice(options.findIndex((o) => o.v === v), 1);
          continue;
        }
      }
      return 'evade';
    }
    if (v === 'auto') return 'auto';
    if (v === 'pay') {
      p.gold--;
      g.log(`${p.name} 付了 1 金币`, { seat: p.seat });
      return 'evade';
    }
    if (v === 'bound') {
      for (const f of bound) {
        prep.used.push(f);
        addExtra(prep, CARD[f.id].str ?? CARD[f.id].craft ?? 0, cardName(f.id), f.id);
      }
      continue;
    }
    if (v === 'freeze') {
      if (yield* castSpell(g, p, g.castable(p, 'freeze')!)) prep.freeze = true;
      continue;
    }
    if (v === 'hound') {
      prep.proxy = 3 + proxyBonus(g, p, proxyFol!, psychic);
      prep.hound = true;
      // 女勇士、忠犬：按代打随从结算（落败被杀死、回合结束；打赢角色时对方只失去 1 条生命）
      prep.proxyCard = proxyFol;
      g.log(`${cardName(proxyFol!.id)}冲了上去`, { seat: p.seat });
      continue;
    }
    if (v === 'artefact') {
      prep.artefact = true;
      const d = g.d6();
      g.log(`【远古神器】掷出 ${d}`, { kind: 'roll', dice: [d], seat: p.seat });
      if (d <= 2) {
        const a = p.objects.find((o) => o.id === 'ancient_artefact')!;
        p.objects = p.objects.filter((o) => o !== a);
        g.discard(a, p);
        g.log('【远古神器】爆炸了', { kind: 'warn', seat: p.seat });
        if (d === 1) yield* g.loseLife(p, 1, '神器爆炸');
      } else if (d === 5) addExtra(prep, 1, cardName('ancient_artefact'), 'ancient_artefact');
      else if (d === 6) addExtra(prep, 3, cardName('ancient_artefact'), 'ancient_artefact');
      continue;
    }
    if (v === 'charm') {
      const lc = p.objects.find((o) => kindOf(o.id) === 'lucky_charm')!;
      p.objects = p.objects.filter((o) => o !== lc);
      g.discard(lc, p);
      prep.fixedRoll = 6;
      continue;
    }
    if (v === 'wand') {
      prep.wand = true;
      const d = g.d6();
      const total = d + craft(s, p);
      if (vs && 'seat' in vs && vs.shell) g.log(`魔法护壳挡住了龙焰：魔法物品对 ${vs.name} 无效`, { seat: p.seat });
      else if (vs && 'seat' in vs) {
        const st = strength(s, vs, { battle: true });
        g.log(`龙焰：${d}+${craft(s, p)}=${total} 对 ${vs.name} 的力量 ${st}`, { kind: 'roll', dice: [d], seat: p.seat });
        if (total > st) yield* g.loseLife(vs, 1, '龙焰魔杖');
      } else if (vs) {
        g.log(`龙焰：${d}+${craft(s, p)}=${total} 对 ${vs.name} ${(vs as Foe).value}`, { kind: 'roll', dice: [d], seat: p.seat });
        if (total > (vs as Foe).value) {
          prep.result = 'win';
          g.s.ext.wandKill = true;
          break;
        }
      }
      continue;
    }
    if (v.startsWith('gspell:')) {
      const [, uid, id] = v.split(':');
      const f = p.followers.find((x) => String(x.uid) === uid)!;
      f.held!.splice(f.held!.indexOf(id), 1);
      if (!f.held!.length) {
        g.log('灯神完成了最后的法术，回到了灯里', { seat: p.seat });
        yield* g.loseFollower(p, f, '灯神');
      }
      g.s.spellDiscard.push(id);
      g.log(`灯神施放【${cardName(id)}】`, { kind: 'card', seat: p.seat, card: id });
      if (yield* counterWindow(g, p, cardName(id))) continue;
      if (id === 'psionic_blast') {
        addExtra(prep, craftValue(p), `灯神施放的${cardName(id)}`, id);
        continue;
      }
      const r = yield* REG.spell[id].battle!(g, p, g.inst(id), vs!, ctx);
      if (r?.extra) addExtra(prep, r.extra, `灯神施放的${cardName(id)}`, id);
      if (r?.proxy !== undefined) prep.proxy = r.proxy;
      if (r?.result) {
        prep.result = r.result;
        break;
      }
      continue;
    }
    if (v.startsWith('bspell:')) {
      const c = g.castables(p).find((x) => String(x.uid) === v.slice(7))!;
      if (!(yield* castSpell(g, p, c))) continue;
      const r = yield* REG.spell[c.id].battle!(g, p, c, vs!, ctx);
      if (r?.extra) addExtra(prep, r.extra, cardName(c.id), c.id);
      if (r?.proxy !== undefined) prep.proxy = r.proxy;
      if (r?.result) {
        prep.result = r.result;
        break;
      }
      continue;
    }
    if (v === 'assassinate') prep.assassinate = !prep.assassinate;
    else if (v.startsWith('psionic:')) {
      const c = g.castables(p).find((x) => String(x.uid) === v.slice(8))!;
      if (yield* castSpell(g, p, c)) addExtra(prep, craftValue(p), cardName(c.id), c.id);
    } else if (v === 'potion') {
      const c = p.objects.find((x) => kindOf(x.id) === 'potion_of_strength')!;
      p.objects = p.objects.filter((x) => x !== c);
      g.discard(c, p);
      p.potion = 2;
      g.log(`${p.name} 喝下力量药水`, { seat: p.seat });
    } else if (v === 'merc') {
      p.gold--;
      p.mercTurn = s.turn;
      g.log(`${p.name} 付给雇佣兵 1 金币`, { seat: p.seat });
    } else if (v.startsWith('raised:')) {
      const f = p.followers.find((x) => String(x.uid) === v.slice(7))!;
      prep.used.push(f);
      addExtra(prep, CARD[f.id].str ?? 0, cardName(f.id), f.id);
    }
    void charmedUsed;
  }
  return prep;
}

/** 与这个对手交战时，这一类东西能否使用（克雷尔：物品；布卡：随从；波尔杜：法术；龙亡灵：武器、盔甲、法术） */
export function banned(rule: EnemyRule | undefined, uses?: 'object' | 'weapon' | 'armour' | 'follower' | 'spell'): boolean {
  if (!rule || !uses) return false;
  if (uses === 'follower') return !!rule.noFollowers;
  if (uses === 'spell') return !!rule.noSpells;
  return !!rule.noObjects || (uses === 'weapon' && !!rule.noWeapons) || (uses === 'armour' && !!rule.noArmour);
}
/** 对手（生物）的特殊规则；角色没有 */
export const foeRule = (vs?: Foe | Player): EnemyRule | undefined => (vs && !('seat' in vs) ? vs.rule : undefined);

/** 代打随从的额外数值（扩展钩子：勇武战旗） */
const proxyBonus = (g: Game, p: Player, f: CardInst, psychic: boolean) => REG.hooks.reduce((a, h) => a + (h.proxyBonus?.(g, p, f, psychic) ?? 0), 0);

/** 本场战斗的固定加成（雇佣兵已付钱） */
const mercBonus = (g: Game, p: Player) => (hasFol(p, 'mercenary') && p.mercTurn === g.s.turn ? 3 : 0);

export function attackBase(g: Game, p: Player, psychic: boolean, ctx: FightCtx, foe?: Foe) {
  // 敌人禁止使用的物品 / 随从 / 武器不计加成
  const r = foe?.rule;
  const noFol = r?.noFollowers || ctx.gladeFollowers;
  const no = { noObjects: r?.noObjects, noFollowers: noFol, noWeapons: r?.noWeapons };
  return psychic
    ? craft(g.s, p, { glade: ctx.glade, psychic: true, vsSpirit: foe?.spirit, magicWeaponsOnly: ctx.magicWeaponsOnly, ...no })
    : strength(g.s, p, { battle: true, glade: ctx.glade, vsDragon: foe?.dragon, magicWeaponsOnly: ctx.magicWeaponsOnly, ...no }) + (noFol ? 0 : mercBonus(g, p));
}

/** attackBase 的逐项明细（界面“为什么”用；不参与结算） */
function attackBaseParts(g: Game, p: Player, psychic: boolean, ctx: FightCtx, foe?: Foe): StatPart[] {
  const r = foe?.rule;
  const noFol = r?.noFollowers || ctx.gladeFollowers;
  const no = { noObjects: r?.noObjects, noFollowers: noFol, noWeapons: r?.noWeapons };
  if (psychic) return craftParts(g.s, p, { glade: ctx.glade, psychic: true, vsSpirit: foe?.spirit, magicWeaponsOnly: ctx.magicWeaponsOnly, ...no });
  const out = strengthParts(g.s, p, { battle: true, glade: ctx.glade, vsDragon: foe?.dragon, magicWeaponsOnly: ctx.magicWeaponsOnly, ...no });
  const m = noFol ? 0 : mercBonus(g, p);
  if (m) out.push({ src: cardName('mercenary'), n: m, card: 'mercenary' });
  return out;
}

/** 扩展钩子给的加成合成一项（钩子不带名字） */
function hookParts(g: Game, p: Player, psychic: boolean, vs: Foe | Player): StatPart[] {
  const n = hookBonus(g, p, psychic, vs);
  return n ? [{ src: '扩展效果', n }] : [];
}

/** 攻击骰减值的来源（弄臣、缠魂、泥沼、愚行之途），与 rollPenalty 一致 */
function penParts(g: Game, p: Player): StatPart[] {
  const out: StatPart[] = p.followers.filter((f) => f.id === 'jester' || f.id === 'haunt').map((f) => ({ src: cardName(f.id), n: 1, card: f.id }));
  if (spaceAt(g.s, p.space).kind === 'bog') out.push({ src: '泥沼', n: 1 });
  else if (p.path === 'path_of_folly') out.push({ src: cardName('path_of_folly'), n: 1, card: 'path_of_folly' });
  return out;
}

/** 代打时的明细 */
function proxyParts(prep: Prep): StatPart[] {
  const who = prep.proxyCard ? cardName(prep.proxyCard.id) : prep.hound ? '忠犬' : '召唤物';
  return [{ src: `${who}代打`, n: prep.proxy ?? 0, ...(prep.proxyCard ? { card: prep.proxyCard.id } : {}) }];
}

/** 收尾：保证各项之和等于 base（万一有漏算的来源，差额记为“其他”），并去掉 0 */
function sideExtras(base: number, parts: StatPart[], pen: StatPart[], post: StatPart[]): { parts: FightPart[]; pen?: FightPart[]; post?: FightPart[] } {
  return { parts: fitParts(base, parts), ...(pen.length ? { pen } : {}), ...(post.length ? { post } : {}) };
}

export function fitParts(base: number, list: StatPart[]): FightPart[] {
  const out = list.filter((x) => x.n);
  const sum = out.reduce((a, x) => a + x.n, 0);
  return sum === base ? out : [...out, { src: '其他', n: base - sum }];
}

/** 生物一方的基础值明细：多张牌合体时逐张列出 */
function foeValueParts(foe: Foe, now: number): StatPart[] {
  const cards = foe.cards ?? [];
  const stat = (id: string) => (foe.psychic ? CARD[id]?.craft : CARD[id]?.str) ?? CARD[id]?.str ?? CARD[id]?.craft ?? 0;
  const split = cards.length > 1 && cards.reduce((a, c) => a + stat(c.id), 0) === foe.value;
  const out: StatPart[] = split
    ? cards.map((c) => ({ src: cardName(c.id), n: stat(c.id), card: c.id }))
    : [{ src: '基础', n: foe.value, ...(cards[0] ? { card: cards[0].id } : {}) }];
  if (now !== foe.value) out.push({ src: '特殊能力', n: now - foe.value });
  return out;
}

function* attackRoll(g: Game, p: Player, psychic: boolean, rule?: EnemyRule, self = true): Gen<number[]> {
  if (rule?.noRoll) return [0];
  const dice = [g.d6()];
  if (rule?.hinder) {
    // 被网缠住：多掷一颗取低
    dice.push(g.d6());
    return [Math.min(...dice)];
  }
  const gear = !rule?.noObjects && !rule?.noWeapons;
  if (!psychic && self && (isChar(p, 'warrior') || (hasObj(p, 'soul_drinker') && magicUsable(g.s, {}, p) && gear))) dice.push(g.d6());
  // 饮魂剑：掷出对子就吞掉一名随从并融化
  if (!psychic && self && dice.length === 2 && dice[0] === dice[1] && hasObj(p, 'soul_drinker') && !isChar(p, 'warrior') && gear) {
    const sd = p.objects.find((o) => o.id === 'soul_drinker')!;
    p.objects = p.objects.filter((o) => o !== sd);
    g.discard(sd, p);
    if (p.followers.length) {
      const f = p.followers[g.rand(p.followers.length)];
      if (yield* g.killFollower(p, f, '饮魂剑')) g.log('【饮魂剑】融化了', { kind: 'warn', seat: p.seat });
      else g.log(`【饮魂剑】吞掉了${cardName(f.id)}，然后融化了`, { kind: 'warn', seat: p.seat });
    } else g.log('【饮魂剑】融化了', { kind: 'warn', seat: p.seat });
  }
  return dice;
}

/** 花命运重掷一颗骰子（命运逆转：改为自选点数）。before 是重掷前的点数（扫把星等扩展要看） */
export function* rerollDie(g: Game, p: Player, before?: number): Gen<number> {
  const d = yield* rerollFace(g, p);
  if (before !== undefined) for (const h of REG.hooks) if (h.fateRerolled) yield* h.fateRerolled(g, p, before, d);
  return d;
}

function* rerollFace(g: Game, p: Player): Gen<number> {
  // 露娜：花命运重掷时直接选点数
  if (hasFol(p, 'luna')) return Number(yield* g.ask(p.seat, 'choice', '露娜：这颗骰子要几点？', [6, 5, 4, 3, 2, 1].map((d) => ({ v: String(d), label: String(d), rate: d / 6 }))));
  // 命运宝珠：掷 2 颗选 1 颗；掷出对子则失去全部命运，宝珠也碎掉
  const orb = p.objects.find((o) => o.id === 'orb_of_destiny');
  // 命运宝珠是“可以”：掷出对子会失去全部命运，命运多时 AI 不轻易用
  if (orb && magicUsable(g.s, {}, p) && (yield* g.yesNo(p.seat, '要不要用【命运宝珠】掷 2 颗骰选 1 颗？（掷出对子会失去全部命运，宝珠也碎掉）', '用宝珠', '照常重掷', [p.fate <= 1 ? 0.4 : 0.1, 0], { resp: { src: 'orb_of_destiny' } }))) {
    const a = g.d6();
    const b = g.d6();
    g.log(`【命运宝珠】掷出 ${a}、${b}`, { kind: 'roll', dice: [a, b], seat: p.seat });
    if (a === b) {
      p.fate = 0;
      p.objects = p.objects.filter((o) => o !== orb);
      g.discard(orb, p);
      g.log(`掷出对子：【命运宝珠】碎了，${p.name} 失去了全部命运`, { kind: 'loss', seat: p.seat });
      return a;
    }
    return Number(yield* g.ask(p.seat, 'choice', '【命运宝珠】：用哪个点数？', [Math.max(a, b), Math.min(a, b)].map((d) => ({ v: String(d), label: String(d), rate: d / 6 }))));
  }
  // 女巫之猫：花命运重掷掷出 1，变成蟾蜍 3 回合
  if (hasFol(p, 'witch_cat')) {
    const d = g.d6();
    if (d === 1) {
      g.log(`【女巫之猫】：重掷出 1，${p.name} 变成一只黏糊糊的小蟾蜍`, { kind: 'warn', seat: p.seat });
      g.toadify(p);
    }
    return d;
  }
  const tw = g.castable(p, 'twist_of_fate');
  if (tw && canCastNow(g, p) && (yield* g.yesNo(p.seat, '要不要施放【命运逆转】，自己定这颗骰子的点数？', '施放', '照常重掷', [0.5, 0], { resp: { src: 'twist_of_fate' } })) && (yield* castSpell(g, p, tw))) {
    return Number(yield* g.ask(p.seat, 'choice', '要几点？', [6, 5, 4, 3, 2, 1].map((d) => ({ v: String(d), label: String(d), rate: d / 6 }))));
  }
  return g.d6();
}

/** 战败时的补救：神盾（4–6 改为平手）、神助法术 */
function* rescueLoss(g: Game, p: Player, rule?: EnemyRule): Gen<boolean> {
  const aegis = rule?.noObjects ? undefined : p.objects.find((o) => o.id === 'aegis');
  if (aegis && magicUsable(g.s, {}, p)) {
    const [d] = yield* g.roll(p, 1, '神盾', { rate: (x) => (x[0] >= 4 ? 1 : -1) });
    if (d >= 4) {
      g.log('【神盾】把这次落败变成了平手', { seat: p.seat });
      return true;
    }
  }
  const di = g.castable(p, 'divine_intervention');
  if (di && canCastNow(g, p) && !rule?.noSpells && (yield* g.yesNo(p.seat, '输了：要不要施放【神助】改成平手？', '施放', '不用', [p.lives <= 2 ? 1 : 0.4, 0], { resp: { src: 'divine_intervention', stakes: lifeStakes(p) } })) && (yield* castSpell(g, p, di))) {
    g.log('【神助】：这次落败改成了平手', { seat: p.seat });
    return true;
  }
  return false;
}

/** 攻击骰的减值（弄臣、缠魂：-1，最低 1） */
export function rollPenalty(g: Game, p: Player) {
  // 林地：泥沼、愚行之途 -1
  return p.followers.filter((f) => f.id === 'jester' || f.id === 'haunt').length + (spaceAt(g.s, p.space).kind === 'bog' || p.path === 'path_of_folly' ? 1 : 0);
}

const best = (dice: number[]) => Math.max(...dice);

/** 扩展钩子给的攻击加成（赏金猎手的随从等） */
export function hookBonus(g: Game, p: Player, psychic: boolean, vs: Foe | Player): number {
  return REG.hooks.reduce((a, h) => a + (h.fightBonus?.(g, p, psychic, vs) ?? 0), 0);
}

/** 连枷：改掷 2 颗骰相加作为攻击骰；掷出对子时对手不能掷攻击骰。返回是否掷出对子 */
function flail(g: Game, p: Player, prep: Prep, dice: number[]): boolean {
  if (!prep.tags.includes('flail') || !dice[0]) return false;
  const a = g.d6();
  const b = g.d6();
  dice.splice(0, dice.length, a + b);
  g.log(`连枷：${a}+${b}=${a + b}${a === b ? '，对子！对手不能掷攻击骰' : ''}`, { kind: 'roll', dice: [a, b], seat: p.seat });
  return a === b;
}

/** 角色对生物 */
export function* fightCreature(g: Game, p: Player, foe: Foe, ctx: FightCtx, extraStart: Option[] = []): Gen<FightResult> {
  const rule = foe.rule;
  const start: Option[] = [...extraStart];
  const inner = foe.inner || regionOf(p.space) === 'inner';
  if (!inner && !ctx.noEvade && !rule?.noEvade && !rule?.noEvadeIf?.(g, p) && !REG.hooks.some((h) => h.noEvade?.(g, p, foe))) {
    const how = canEvadeIn(p);
    if (how) start.push({ v: 'evade', label: `回避（${how}）`, rate: 0.3 });
    if (isChar(p, 'merchant') && p.gold > 0 && foe.cards?.every((c) => CARD[c.id].sub === 'dragon' || CARD[c.id].sub === 'monster')) start.push({ v: 'pay', label: '付 1 金币回避（商人）', rate: 0.35 });
    if (canCastNow(g, p) && !ctx.glade && !rule?.noSpells) {
      if (g.castable(p, 'invisibility')) start.push({ v: 'evade:invis', label: '施放【隐身术】回避', rate: 0 });
      if (g.castable(p, 'cloak_of_shadows')) start.push({ v: 'evade:cloak', label: '施放【暗影斗篷】回避', rate: 0 });
      if (g.castable(p, 'immobility') && !spellBlocked(g, 'immobility', foe)) start.push({ v: 'evade:immob', label: '施放【定身术】定住它，然后回避', rate: 0 });
    }
  }
  const value = () => (rule?.value ? rule.value(g, p, foe.psychic) : foe.value);
  let foeDoubles = false;
  const prep = yield* prepare(g, p, foe.psychic, ctx, foe.name, true, start, foe);
  if (prep === 'evade') {
    g.log(`${p.name} 回避了${foe.name}`, { seat: p.seat });
    return 'evade';
  }
  if (prep === 'auto') return 'win';
  if (prep.result) {
    g.s.ext.lastFight = { me: 0, foe: 0 };
    for (const h of REG.hooks) if (h.fightOver) yield* h.fightOver(g, p, prep.result, foe.psychic, []);
    return yield* settle(g, p, foe, ctx, prep.result);
  }
  // 扩展：生物攻击骰固定为某点数（野性饥渴）
  let foeFixed: number | undefined;
  for (const h of REG.hooks) if (foeFixed === undefined && h.fixCreatureRoll) foeFixed = (yield* h.fixCreatureRoll(g, p, foe)) ?? undefined;
  // 召唤物代打：用它的数值，输了不掉血
  const wctx = { ...ctx, magicWeaponsOnly: rule?.magicWeaponsOnly };
  const base = prep.proxy ?? attackBase(g, p, foe.psychic, wctx, foe) + prep.extra + hookBonus(g, p, foe.psychic, foe);
  const pen = prep.proxy !== undefined ? 0 : rollPenalty(g, p);
  // 明细（只给界面看）：和 base 同一时刻算
  const baseParts = prep.proxy !== undefined ? proxyParts(prep) : [...attackBaseParts(g, p, foe.psychic, wctx, foe), ...prep.why, ...hookParts(g, p, foe.psychic, foe)];
  const pens = prep.proxy !== undefined ? [] : penParts(g, p);
  let foeParts: StatPart[] = [];
  let post: StatPart[] = [];
  const noRoll = rule?.noRoll || rule?.noRollIf?.(g, p);
  let dice: number[] = [];
  let foeRoll: number[] = [];
  let foeBase = 0;
  let foeTotal = 0;
  let total = 0;
  let result: FightResult = 'tie';
  for (let attempt = 0; ; attempt++) {
    // 雾龙：战前掷 2 颗骰，角色用较低的、敌人用较高的
    const pair = rule?.pairRoll && !noRoll ? [g.d6(), g.d6()] : null;
    if (pair) g.log(`${foe.name}：掷出 ${pair.join('、')}，${p.name} 用较小的 ${Math.min(...pair)}，它用较大的 ${Math.max(...pair)}`, { kind: 'roll', dice: [...pair], seat: p.seat });
    // 厄运术：攻击骰直接为 1，不能重掷
    const forced = pair || prep.fixedRoll || noRoll || prep.proxy !== undefined ? undefined : yield* forcedRoll(g, p, (x) => (base + Math.max(1, x[0] - pen) > value() + 3.5 ? 1 : -1));
    const locked = forced !== undefined;
    dice = pair ? [Math.min(...pair)] : locked ? [forced] : prep.fixedRoll && !noRoll ? [prep.fixedRoll] : yield* attackRoll(g, p, foe.psychic, noRoll ? { ...rule, noRoll: true } : rule, prep.proxy === undefined);
    // 淬毒匕首：战斗中攻击骰掷出 1 时再掷一颗加上
    if (!foe.psychic && dice.length === 1 && dice[0] === 1 && hasObj(p, 'poisoned_dagger') && !rule?.noObjects && !rule?.noWeapons) {
      const d2 = g.d6();
      g.log(`【淬毒匕首】：再掷出 ${d2}`, { kind: 'roll', dice: [d2], seat: p.seat });
      dice = [1 + d2];
    }
    const flailDoubles = prep.proxy === undefined && !noRoll && !locked ? flail(g, p, prep, dice) : false;
    // 鲜血连枷：改掷 2 颗骰相加，掷出对子自动落败
    const bloodDoubles = prep.proxy === undefined && !noRoll && !pair && dice[0] ? REG.hooks.some((h) => h.attackDice?.(g, p, dice, foe.psychic, foe)) : false;
    let deadly = false;
    foeDoubles = false;
    if (prep.assassinate || prep.freeze || flailDoubles) foeRoll = [];
    else if (pair) foeRoll = [Math.max(...pair)];
    else if (rule?.extraDie || rule?.deadlyDoubles) {
      const a = g.d6();
      const b = g.d6();
      foeRoll = [Math.max(a, b)];
      deadly = !!rule.deadlyDoubles && a === b;
      foeDoubles = !!rule.extraDie && a === b;
    } else foeRoll = [g.d6()];
    if (foeFixed !== undefined && foeRoll.length) {
      foeRoll = [foeFixed];
      deadly = false;
      foeDoubles = false;
    }
    // 怒生系列：攻击骰低于其数值时再掷 1 骰加上
    if (foeRoll.length && rule?.bonusDie?.(foeRoll[0])) {
      const extra = g.d6();
      g.log(`${foe.name}怒火中烧，再掷 ${extra}`, { kind: 'roll', dice: [extra] });
      foeRoll = [foeRoll[0] + extra];
    }
    // 血月：白天每个生物攻击 -1（最低 1），夜晚 +1
    const tmod = g.s.options.packs.includes('blood_moon') ? (g.s.ext.night ? 1 : -1) * Math.max(1, foe.cards?.length ?? 1) : 0;
    foeBase = value() + (ctx.runes && foeRoll.length ? 2 : 0) + tmod;
    foeParts = [...foeValueParts(foe, foeBase - (ctx.runes && foeRoll.length ? 2 : 0) - tmod), { src: '符文', n: ctx.runes && foeRoll.length ? 2 : 0 }, { src: g.s.ext.night ? '夜晚' : '白天', n: tmod }];
    post = [];
    foeTotal = Math.max(1, foeBase + (foeRoll[0] ?? 0));
    const myRoll = () => (dice[0] === 0 ? 0 : Math.max(1, best(dice) - pen));
    total = base + myRoll();
    g.log(`${p.name} ${base}+${myRoll()}=${total}　对　${foe.name} ${foeBase}${foeRoll.length ? '+' + foeRoll[0] : '（被暗杀，不掷骰）'}=${foeTotal}`, { seat: p.seat, dice: dice[0] ? [...dice] : undefined });
    // 扩展：迫使生物重掷攻击骰（法老之冠）；固定点数的攻击骰不能重掷
    if (foeRoll.length && foeFixed === undefined) for (const h of REG.hooks) if (h.creatureReroll && (yield* h.creatureReroll(g, p, foe, total, foeTotal, foeRoll[0]))) {
      foeRoll = [rule?.extraDie ? Math.max(g.d6(), g.d6()) : g.d6()];
      foeTotal = Math.max(1, foeBase + foeRoll[0]);
      g.log(`${foe.name}重掷攻击骰：${foeRoll[0]}，攻击 ${foeTotal}`, { seat: p.seat, dice: [...foeRoll] });
      break;
    }
    // 獠牙：每场战斗可以免费重掷一次攻击骰
    if (total <= foeTotal && dice[0] !== 0 && prep.proxy === undefined && !locked && hasFol(p, 'fang') && !prep.tags.includes('fang') && !rule?.noFollowers
      && (yield* g.yesNo(p.seat, `你 ${total} 对 ${foe.name} ${foeTotal}：要不要让【獠牙】帮你免费重掷攻击骰？`, '重掷', '接受', [0.5, 0], { resp: { src: 'fang' }, ...rerollInfo(g, p, foe, { dice, base, pen, foeRoll: foeRoll[0] ?? null, foeBase, auto: bloodDoubles, deadly }) }))) {
      prep.tags.push('fang');
      const lowI = dice.indexOf(Math.min(...dice));
      dice[lowI] = g.d6();
      total = base + myRoll();
      g.log(`【獠牙】：重掷为 ${dice.join('、')}，攻击 ${total}`, { seat: p.seat, dice: [...dice] });
    }
    if (total <= foeTotal && g.fateToSpend(p) > 0 && dice[0] !== 0 && !rule?.noFate && !locked) {
      const lowI = dice.indexOf(Math.min(...dice));
      const need = foeTotal - base + 1;
      const pWin = Math.max(0, 7 - need) / 6;
      const again = yield* g.yesNo(p.seat, `你 ${total} 对 ${foe.name} ${foeTotal}，要不要花 1 点命运重掷攻击骰？`, '重掷', '接受', [pWin - 0.25 + (total === foeTotal ? 0 : 0.2), 0], { resp: { src: 'rule:fate', name: '命运重掷', stakes: rerollStakes(p, total, foeTotal, base - pen) }, ...rerollInfo(g, p, foe, { dice, base, pen, foeRoll: foeRoll[0] ?? null, foeBase, auto: bloodDoubles, deadly }) });
      if (again) {
        g.payFate(p);
        if (!(yield* fateRerollGate(g, p, 'light', p))) {
          const was = dice[lowI];
          dice[lowI] = yield* rerollDie(g, p, dice[lowI]);
          dice[lowI] = yield* afterFateReroll(g, p, 'light', p, dice[lowI], (d) => d);
          total = base + myRoll();
          g.log(`${p.name} 花 1 点命运重掷：${dice.join('、')}，攻击 ${total}`, { seat: p.seat, dice: [...dice] });
          for (const c of foe.cards ?? []) if (REG.enemy[c.id]?.afterReroll) yield* REG.enemy[c.id].afterReroll!(g, p, was, dice[lowI]);
          if (!alive(p)) return 'lose';
        }
      }
    }
    // 扩展：改攻击骰点数（蛛后的爬蛛、神灯、弯刀）、重掷敌人的攻击骰（玛布的护身符）。rate 按能否胜过敌人估值
    if (dice[0] && prep.proxy === undefined) for (const h of REG.hooks) if (h.adjustRoll) {
      const ft = foeTotal;
      yield* h.adjustRoll(g, p, dice, '攻击骰', (d) => {
        const t = base + Math.max(1, best(d) - pen);
        return t > ft ? 1 : t === ft ? 0 : -1;
      }, { psychic: foe.psychic, vs: foe });
      total = base + myRoll();
    }
    if (foeRoll.length) for (const h of REG.hooks) if (h.foeRoll) {
      const r = yield* h.foeRoll(g, p, foe, foeRoll[0], total, foeBase);
      if (r === null) continue;
      foeRoll = [r];
      foeTotal = Math.max(1, foeBase + r);
    }
    // 真理之剑、怒生魔杖、月之咒、荒野之赐：看过双方的攻击骰再改
    if (dice[0] && prep.proxy === undefined && alive(p)) {
      const before = total;
      for (const h of REG.hooks) if (h.attackRolled) yield* h.attackRolled(g, p, { mine: dice, theirs: foeRoll, psychic: foe.psychic, vs: foe, score: () => [base + myRoll(), foeTotal] });
      total = base + myRoll();
      if (total !== before) g.log(`${p.name} 的攻击骰改为 ${dice.join('、')}，攻击 ${total}`, { seat: p.seat, dice: [...dice] });
    }
    // 扩展：攻击骰（含上面的改点数）定下来之后的加成（锈火铳）
    if (dice[0] !== 0 && prep.proxy === undefined && alive(p)) for (const h of REG.hooks) if (h.afterAttackRoll) {
      const plus = yield* h.afterAttackRoll(g, p, total, foeTotal, foe.psychic, foe);
      if (plus) {
        total += plus;
        post.push({ src: '攻击骰后的加成', n: plus });
        g.log(`${p.name} 攻击 +${plus}：${total}`, { seat: p.seat });
      }
    }
    // 先驱者的使者们：看角色的攻击骰结算
    for (const c of foe.cards ?? []) {
      const ar = REG.enemy[c.id]?.afterRoll;
      if (!ar || !dice[0]) continue;
      const plus = yield* ar(g, p, dice);
      if (plus) {
        foeBase += plus;
        foeTotal += plus;
        foeParts.push({ src: cardName(c.id), n: plus, card: c.id });
        g.log(`${foe.name}攻击 +${plus}：${foeTotal}`, { seat: p.seat });
      }
    }
    if (!alive(p)) return 'lose';
    result = total > foeTotal ? 'win' : total < foeTotal ? 'lose' : 'tie';
    if (bloodDoubles) {
      g.log(`【鲜血连枷】掷出对子，${p.name} 自动落败`, { kind: 'warn', seat: p.seat });
      result = 'lose';
    }
    const bauble = rule?.noObjects ? undefined : p.objects.find((o) => o.id === 'celestial_bauble');
    if (result !== 'win' && foe.psychic && foe.cards?.length && bauble && magicUsable(g.s, ctx, p)
      && (yield* g.yesNo(p.seat, `你 ${total} 对 ${foe.name} ${foeTotal}：要不要弃掉【天界宝珠】直接获胜？`, '用宝珠', '不用', [0.6, 0], { resp: { src: 'celestial_bauble' } }))) {
      p.objects = p.objects.filter((o) => o !== bauble);
      g.discard(bauble, p);
      g.log('【天界宝珠】大放光芒', { seat: p.seat });
      result = 'win';
    }
    if (rule?.autoLoseIf && dice[0] && rule.autoLoseIf(g, p, best(dice))) {
      g.log(`攻击骰太低，${p.name} 自动落败`, { seat: p.seat });
      result = 'lose';
    }
    if (deadly) {
      g.log(`${foe.name}掷出对子——致命一击！`, { kind: 'warn', seat: p.seat });
      yield* g.loseLife(p, p.lives, foe.name);
      return 'lose';
    }
    // 亚马逊：战斗失败或平手时可以重打一次
    if (result !== 'win' && attempt === 0 && !foe.psychic && isChar(p, 'amazon') && prep.proxy === undefined
      && (yield* g.yesNo(p.seat, `${result === 'lose' ? '输了' : '打平了'}：亚马逊可以不算这次，再打一次（第二次的结果必须接受）`, '重打', '接受', [0.6, 0], { resp: { src: 'char:amazon' } }))) continue;
    // 报复术：无视结果再打一次
    if (result !== 'win' && attempt === 0 && prep.proxy === undefined && alive(p)) {
      let again = false;
      for (const h of REG.hooks) if (!again && h.refight) again = yield* h.refight(g, p, result, foe.psychic, foe);
      if (again) continue;
    }
    break;
  }
  if (result === 'lose' && prep.proxy === undefined && (yield* rescueLoss(g, p, rule))) result = 'tie';
  // 攻击骰也记下来（冥界疫魔等：攻击骰低于它就死）
  g.s.ext.lastFight = { me: total, foe: foeTotal, myRoll: dice[0] ? Math.max(1, best(dice) - pen) : 0, foeRoll: foeRoll[0] ?? 0 };
  if (prep.proxy === undefined) for (const h of REG.hooks) if (h.fightResult) result = yield* h.fightResult(g, p, result, foe.psychic, foe);
  for (const f of prep.used) {
    g.log(`${cardName(f.id)}战斗后离去`, { seat: p.seat });
    yield* g.loseFollower(p, f, '助战后离去');
  }
  g.s.ext.lastFight = { me: total, foe: foeTotal };
  const info: FightInfo = {
    psychic: foe.psychic,
    a: { name: prep.proxy !== undefined ? '召唤物' : p.name, base, roll: dice[0] ? dice : [], total, ...(prep.proxy === undefined && p.char ? { char: p.char } : {}), ...sideExtras(base, baseParts, dice[0] ? pens : [], post) },
    b: { name: foe.name, base: foeBase, roll: foeRoll, total: foeTotal, ...(foe.cards?.[0] ? { card: foe.cards[0].id } : foe.art ? { art: foe.art } : {}), ...sideExtras(foeBase, foeParts, [], []) },
    result: result as FightInfo['result'],
  };
  g.log(result === 'win' ? `${p.name} 击败了${foe.name}` : result === 'lose' ? `${p.name} 被${foe.name}击败` : `${p.name} 与${foe.name}打成平手`, { kind: 'fight', seat: p.seat, fight: info });
  noteFight(g.s, p, info.a, info.b, info.result, true, foe.psychic);
  if (result === 'lose' && prep.proxy !== undefined) {
    if (prep.proxyCard) {
      // 代打的随从战死（女武神可以让它复活）
      if (!(yield* g.killFollower(p, prep.proxyCard, '代你战死'))) g.log(`${cardName(prep.proxyCard.id)}战死了，${p.name} 的回合结束`, { seat: p.seat });
      throw new EndTurn('代打者战死');
    }
    if (prep.hound) {
      const h = p.followers.find((f) => f.id === 'faithful_hound' || f.id === 'champion');
      if (!h || !(yield* g.killFollower(p, h, '代你战死'))) g.log(`${h ? cardName(h.id) : '忠犬'}战死了，${p.name} 的回合结束`, { seat: p.seat });
      else g.log(`${p.name} 的回合结束`, { seat: p.seat });
    } else g.log(`召唤物输了，${p.name} 的回合结束`, { seat: p.seat });
    return 'tie';
  }
  for (const h of REG.hooks) if (h.fightOver) yield* h.fightOver(g, p, result, foe.psychic, prep.proxy === undefined && dice[0] ? dice : []);
  const fin = yield* settle(g, p, foe, ctx, result);
  // 代打的随从赢了或打平（友善巨人）
  if (prep.proxyCard && (fin === 'win' || fin === 'tie')) for (const h of REG.hooks) if (h.proxyResult) yield* h.proxyResult(g, p, prep.proxyCard, fin);
  if (foeDoubles && foe.cards?.[0] && rule?.afterDoubles && alive(p)) yield* rule.afterDoubles(g, p, foe.cards[0], fin);
  return fin;
}

/** 战斗结果的后续：失去生命、再生、符文剑 / 窃命刃、战胜奖励 */
function* settle(g: Game, p: Player, foe: Foe, ctx: FightCtx, result: FightResult): Gen<FightResult> {
  const rule = foe.rule;
  const card = foe.cards?.[0];
  if (result === 'lose' || result === 'tie') for (const c of foe.cards ?? []) if (REG.enemy[c.id]?.afterFight) yield* REG.enemy[c.id].afterFight!(g, p, c, result);
  if (result === 'lose') {
    if (g.s.ext.divineProtection) {
      g.log('【神佑】：这次落败没有失去生命', { seat: p.seat });
      return result;
    }
    if (card && rule?.replaceLoss && (yield* rule.replaceLoss(g, p, card))) return result;
    // 龙亡灵 / 克雷尔：不能用盔甲（含灵能战斗的护法头盔、镜盾）
    const noArm = !!rule?.noArmour || !!rule?.noObjects;
    // 大灾变的诅咒林地：保命的随从（殉道圣徒、生魂替身……）也不能用
    const lost = yield* g.loseLife(p, 1, foe.name, { armour: !foe.psychic && !noArm, fight: true, psychic: foe.psychic && !noArm, rule: ctx.gladeFollowers ? { ...rule, noFollowers: true } : rule });
    if (lost && card && rule?.onDefeat && alive(p)) yield* rule.onDefeat(g, p, card);
    // 屠魔者在战败时离开；战马在战斗中失去生命时离开
    for (const f of p.followers.filter((x) => x.id === 'fiend_slayer' || (lost && kindOf(x.id) === 'warhorse') || (x.id === 'singe' && foe.dragon))) {
      g.log(`${cardName(f.id)}离开了你`, { seat: p.seat });
      yield* g.loseFollower(p, f, '离开');
    }
    return result;
  }
  if (result === 'win' && foe.cards?.length) {
    // 复生 / 守护（施放于敌人）：别的角色可以让这场击杀算作平手
    const saver = (q: Player) => g.castables(q).find((c) => (c.id === 'resurrection' || c.id === 'preservation') && !spellBlocked(g, c.id, foe));
    const holders = g.others(p).filter((q) => saver(q) && canCastNow(g, q));
    if (holders.length) {
      const ans = yield* g.askAll(holders.map((q) => ({ seat: q.seat, tag: 'spell' as const, prompt: `${p.name} 就要杀死${foe.name}了，要不要施放【${cardName(saver(q)!.id)}】保住它？（算作平手）`, options: [{ v: 'yes', label: '施放', rate: -0.1 }, { v: 'no', label: '不施放', rate: 0 }], resp: { def: 'no', src: saver(q)!.id } })));
      const i = ans.indexOf('yes');
      if (i >= 0 && (yield* castSpell(g, holders[i], saver(holders[i])!))) {
        g.log(`${foe.name}被保住了，算作平手`);
        return 'tie';
      }
    }
  }
  if (result === 'win' && rule?.winCheck && card && !rule.winCheck(g, p, card)) {
    g.log(`${foe.name}没有被真正摧毁，算作平手`);
    return 'tie';
  }
  if (result === 'win' && rule?.regen) {
    const d = g.d6();
    g.log(`${foe.name}再生检定：${d}`, { kind: 'roll', dice: [d] });
    if (d <= rule.regen) {
      g.log(`${foe.name}再生了，算作平手`);
      return 'tie';
    }
  }
  if (result === 'win' && !foe.psychic) yield* swashbuckle(g, p);
  if (result === 'win' && foe.cards?.length) {
    if (!foe.psychic && runeswordUsable(g, p, ctx)) g.gainLife(p, 1);
    if (!foe.psychic && hasObj(p, 'fate_stealer') && magicUsable(g.s, ctx, p)) g.gainFate(p, 1);
    for (const h of REG.hooks) if (h.afterVictory) yield* h.afterVictory(g, p, null, foe);
  }
  return result;
}

/** 剑客：自己回合内赢得战斗，可以多进行一个回合（每轮一次） */
function* swashbuckle(g: Game, p: Player): Gen {
  if (!isChar(p, 'swashbuckler') || g.s.active !== p.seat || p.swashRound === g.s.round) return;
  p.swashRound = g.s.round;
  g.s.extraTurns++;
  g.log(`${p.name} 乘胜追击，再来一个回合`, { kind: 'warn', seat: p.seat });
}

function runeswordUsable(g: Game, p: Player, ctx: FightCtx) {
  return hasObj(p, 'runesword') && magicUsable(g.s, ctx, p) && weaponBonus(g.s, p, { battle: true, glade: ctx.glade }) > 0;
}

// =====================================================================
// 角色对角色
// =====================================================================

export const PSYCHIC_ATTACKERS = ['wizard', 'sorceress', 'ghoul', 'dark_cultist', 'necromancer', 'vampiress'];

/** 遭遇另一名角色：攻击或使用能力。之后回合结束。 */
export function* encounterCharacter(g: Game, a: Player, b: Player, forced = false): Gen {
  // 扩展：遭遇角色时（恐惧号角）
  for (const h of REG.hooks) if (h.beforePvp) yield* h.beforePvp(g, a, b);
  if (!alive(a) || !alive(b)) throw new EndTurn();
  const opts: Option[] = [];
  // 骑士不攻击善良角色（谕令王冠上除外）
  const mayAttack = !(isChar(a, 'knight') && b.align === 'good' && a.space !== 'crown');
  // 扩展：侠义骑士不攻击力量低于自己的角色
  const hookOk = (psy: boolean) => REG.hooks.every((h) => h.canAttack?.(g, a, b, psy) ?? true);
  // 攻击的胜率（不算对方的战前准备，标“约”）：只给界面看
  const pvpOdds = (psy: boolean) => {
    const o = fightOddsIn(g, a.seat, b, psy);
    return o ? { odds: brief(o) } : {};
  };
  if (mayAttack && hookOk(false)) opts.push({ v: 'battle', label: `攻击 ${b.name}`, rate: 0.3, ...pvpOdds(false) });
  if (mayAttack && hookOk(true) && a.toad === 0 && (PSYCHIC_ATTACKERS.includes(a.char!) || (hasObj(a, 'crystal_sceptre') && magicUsable(g.s, {}, a)))) opts.push({ v: 'psychic', label: `对 ${b.name} 发动灵能攻击`, rate: 0.3, ...pvpOdds(true) });
  if ([a.quest, ...(a.moreQuests ?? [])].some((q) => q?.id === 'q_fm_give_gold') && a.gold >= 1) opts.push({ v: 'givegold', label: `给 ${b.name} 1 金币（任务）`, rate: 0.7 });
  if (isChar(a, 'merchant') && a.objects.some((x) => !protectedObj(x)) && b.objects.some((x) => !protectedObj(x))) opts.push({ v: 'trade', label: `和 ${b.name} 交换一件物品`, rate: 0.2 });
  if (isChar(a, 'thief') && (b.gold > 0 || b.objects.some((x) => !protectedObj(x)))) opts.push({ v: 'steal', label: `偷 ${b.name} 1 金币或 1 件物品`, rate: 0.6 });
  if (isChar(a, 'sorceress') && (b.gold > 0 || b.objects.some((x) => !protectedObj(x)))) opts.push({ v: 'beguile', label: `蛊惑 ${b.name}（成功就拿 1 金币或 1 件物品）`, rate: 0.3 });
  const takeable = (f: CardInst, ids: string[] | null, except: string[]) => !f.raised && !f.charmed && f.id !== 'cursed_by_a_hag' && f.id !== 'poltergeist' && (ids ? ids.includes(kindOf(f.id)) : !except.includes(kindOf(f.id)));
  if (isChar(a, 'sorceress') && b.followers.some((f) => takeable(f, null, ['maiden', 'unicorn', 'princess']))) opts.push({ v: 'takeFollower', label: `夺走 ${b.name} 的一名随从`, rate: 0.5 });
  if (isChar(a, 'minstrel') && b.followers.some((f) => takeable(f, ['maiden', 'princess'], []))) opts.push({ v: 'takeMaiden', label: `带走 ${b.name} 的少女或公主`, rate: 0.6 });
  if (!forced) for (const h of REG.hooks) if (h.pvpMenu) opts.push(...h.pvpMenu(g, a, b));
  if (forced) {
    if (!opts.some((o) => o.v === 'battle')) opts.unshift({ v: 'battle', label: `攻击 ${b.name}`, rate: 0.3, ...pvpOdds(false) });
    for (let i = opts.length - 1; i >= 0; i--) if (opts[i].v !== 'battle' && opts[i].v !== 'psychic') opts.splice(i, 1);
  }
  // 持光者结局：角色之间不能互相攻击
  if (REG.ending[g.s.ending]?.noPvp) for (let i = opts.length - 1; i >= 0; i--) if (opts[i].v === 'battle' || opts[i].v === 'psychic') opts.splice(i, 1);
  if (!opts.length) {
    g.log(`${a.name} 不能攻击 ${b.name}`, { seat: a.seat });
    throw new EndTurn();
  }
  const v = yield* g.ask(a.seat, 'pvp', `遭遇 ${b.name}`, opts);
  for (const h of REG.hooks) if (h.pvpAction && (yield* h.pvpAction(g, a, b, v))) throw new EndTurn();
  if (v === 'givegold') {
    a.gold--;
    b.gold++;
    g.log(`${a.name} 送给 ${b.name} 1 金币`, { seat: a.seat });
    markVisit(a, 'gave_gold');
    yield* questCheck(g, a);
    throw new EndTurn();
  }
  if (v === 'trade') {
    const mine = yield* g.ask(a.seat, 'target', '拿出你的哪件物品？', a.objects.filter((x) => !protectedObj(x)).map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: -itemRate(o.id) })));
    const theirs = yield* g.ask(a.seat, 'target', `换 ${b.name} 的哪件物品？`, b.objects.filter((x) => !protectedObj(x)).map((o) => ({ v: String(o.uid), label: cardName(o.id), rate: itemRate(o.id) })));
    const x = a.objects.find((o) => String(o.uid) === mine)!;
    const y = b.objects.find((o) => String(o.uid) === theirs)!;
    a.objects = a.objects.filter((o) => o !== x);
    b.objects = b.objects.filter((o) => o !== y);
    g.log(`${a.name} 用【${cardName(x.id)}】换走了 ${b.name} 的【${cardName(y.id)}】`, { seat: a.seat });
    a.objects.push(y);
    b.objects.push(x);
    for (const pl of [a, b]) for (const o of [...pl.objects]) if (!canOwn(pl, o.id)) g.ditch(pl, o);
    yield* g.fixSpells(a);
    yield* g.fixSpells(b);
    throw new EndTurn();
  }
  g.log(`${a.name} 遭遇 ${b.name}`, { seat: a.seat });

  // 被攻击或被使用能力的一方可以回避
  if (yield* defenderEvades(g, b, a, v === 'battle' || v === 'psychic' ? v === 'psychic' : undefined)) throw new EndTurn('对方回避');
  // 智者：投奔遭遇他主人的角色
  const wise = b.followers.find((f) => f.id === 'wise_man');
  if (wise) {
    b.followers = b.followers.filter((f) => f !== wise);
    g.log(`智者离开 ${b.name}，投奔了 ${a.name}`, { seat: a.seat });
    yield* g.give(a, wise);
    yield* g.fixSpells(b);
  }

  if (v === 'steal' || v === 'beguile') {
    if (v === 'beguile') {
      const need = b.align === 'good' ? 6 : b.align === 'neutral' ? 5 : 4;
      const [d] = yield* g.roll(a, 1, '蛊惑', { rate: (x) => (x[0] >= need ? 1 : -1) });
      if (d < need) {
        g.log(`${a.name} 蛊惑失败`, { seat: a.seat });
        throw new EndTurn();
      }
    }
    yield* takeGoldOrObject(g, a, b);
    throw new EndTurn();
  }
  if (v === 'takeFollower' || v === 'takeMaiden') {
    const list = b.followers.filter((f) => (v === 'takeMaiden' ? takeable(f, ['maiden', 'princess'], []) : takeable(f, null, ['maiden', 'unicorn', 'princess'])));
    if (!list.length) throw new EndTurn();
    const pick = yield* g.ask(a.seat, 'target', '带走哪名随从？', list.map((f) => ({ v: String(f.uid), label: cardName(f.id) })));
    const f = list.find((x) => String(x.uid) === pick)!;
    yield* g.takeFrom(a, b, f, '带走');
    throw new EndTurn();
  }
  yield* characterBattle(g, a, b, v === 'psychic');
  throw new EndTurn();
}

/** psychic：对方要和你战斗（true 灵能战斗）时给出不回避的胜率；用能力（偷窃、蛊惑……）时为 undefined */
function* defenderEvades(g: Game, b: Player, a: Player, psychic?: boolean): Gen<boolean> {
  const opts: Option[] = [];
  const how = regionOf(b.space) !== 'crown' ? canEvadeIn(b) : null;
  if (how) opts.push({ v: 'evade', label: `回避（${how}）`, rate: 0.4 });
  if (canCastNow(g, b) && g.castable(b, 'invisibility')) opts.push({ v: 'invis', label: '施放【隐身术】回避', rate: 0.2 });
  const ip = b.objects.find((o) => o.id === 'invisibility_potion');
  if (ip && magicUsable(g.s, {}, b)) opts.push({ v: 'ipotion', label: '喝下隐身药水回避', rate: 0.1 });
  if (canCastNow(g, b) && g.castable(b, 'cloak_of_shadows')) opts.push({ v: 'cloak', label: '施放【暗影斗篷】回避', rate: 0.2 });
  // 扩展：伪装术
  for (const h of REG.hooks) if (h.evadeMenu) opts.push(...h.evadeMenu(g, b, a));
  if (!opts.length) return false;
  opts.push({ v: 'no', label: '不回避', rate: 0 });
  const od = psychic === undefined ? null : fightOddsIn(g, b.seat, a, psychic, { defender: true });
  if (od) opts[opts.length - 1].odds = brief(od);
  const v = yield* g.ask(b.seat, 'yesno', `${a.name} 要对你出手，要不要回避？`, opts, od ? { odds: oddsInfo(od) } : {});
  if (v === 'no') return false;
  for (const h of REG.hooks) if (h.evadeAction) {
    const r = yield* h.evadeAction(g, b, a, v);
    if (r === null) continue;
    if (r) g.log(`${b.name} 回避了 ${a.name}`, { seat: b.seat });
    return r;
  }
  if (v === 'invis' && !(yield* castSpell(g, b, g.castable(b, 'invisibility')!))) return false;
  if (v === 'cloak' && !(yield* castSpell(g, b, g.castable(b, 'cloak_of_shadows')!))) return false;
  if (v === 'ipotion') {
    b.objects = b.objects.filter((o) => o !== ip);
    g.discard(ip!, b);
  }
  g.log(`${b.name} 回避了 ${a.name}`, { seat: b.seat });
  return true;
}

function* takeGoldOrObject(g: Game, a: Player, b: Player): Gen {
  const opts: Option[] = [];
  if (b.gold > 0) opts.push({ v: 'gold', label: '1 金币', rate: 0.3 });
  for (const o of b.objects.filter((x) => !protectedObj(x))) opts.push({ v: String(o.uid), label: cardName(o.id), rate: kindOf(o.id) === 'talisman' ? 1 : 0.4 });
  if (!opts.length) return;
  const v = yield* g.ask(a.seat, 'reward', `从 ${b.name} 那里拿走什么？`, opts);
  if (v === 'gold') {
    b.gold--;
    a.gold++;
    g.log(`${a.name} 从 ${b.name} 那里拿走 1 金币`, { seat: a.seat });
    return;
  }
  const o = b.objects.find((x) => String(x.uid) === v)!;
  yield* g.takeFrom(a, b, o);
}

/** 两名角色交战。攻击方可选灵能战斗（巫师、女术士、食尸鬼）。 */
export function* characterBattle(g: Game, a: Player, b: Player, psychic: boolean): Gen {
  // 扩展：交战之前（尖刺盾）
  for (const h of REG.hooks) if (h.beforeBattle) yield* h.beforeBattle(g, a, b, psychic);
  if (!alive(a) || !alive(b)) return;
  const ctx: FightCtx = {};
  const pa = yield* prepare(g, a, psychic, ctx, b.name, true, [], b);
  if (pa === 'evade' || pa === 'auto' || pa.result) return;
  const pb = yield* prepare(g, b, psychic, ctx, a.name, false, [], a, pa);
  if (pb === 'evade' || pb === 'auto' || pb.result) return;
  const avenger = hasFol(a, 'holy_avenger') && b.align === 'evil';
  const baseA = pa.proxy ?? attackBase(g, a, psychic, ctx) + pa.extra + (avenger ? 3 : 0) + hookBonus(g, a, psychic, b);
  const baseB = pb.proxy ?? attackBase(g, b, psychic, ctx) + pb.extra + hookBonus(g, b, psychic, a);
  const penA = pa.proxy !== undefined ? 0 : rollPenalty(g, a);
  const penB = pb.proxy !== undefined ? 0 : rollPenalty(g, b);
  // 明细（只给界面看）
  const partsA = pa.proxy !== undefined ? proxyParts(pa) : [...attackBaseParts(g, a, psychic, ctx), ...pa.why, ...(avenger ? [{ src: cardName('holy_avenger'), n: 3, card: 'holy_avenger' }] : []), ...hookParts(g, a, psychic, b)];
  const partsB = pb.proxy !== undefined ? proxyParts(pb) : [...attackBaseParts(g, b, psychic, ctx), ...pb.why, ...hookParts(g, b, psychic, a)];
  const pensA = pa.proxy !== undefined ? [] : penParts(g, a);
  const pensB = pb.proxy !== undefined ? [] : penParts(g, b);
  let da: number[] = [];
  let db: number[] = [];
  // 扩展在攻击骰定下来之后给的加成（锈火铳）
  let plusA = 0;
  let plusB = 0;
  const tot = () => [baseA + plusA + (da[0] ? Math.max(1, best(da) - penA) : 0), baseB + plusB + (db.length ? Math.max(1, best(db) - penB) : 0)];
  const flip = (r: FightResult): FightResult => (r === 'win' ? 'lose' : r === 'lose' ? 'win' : r);
  let ta = 0;
  let tb = 0;
  let res: FightResult = 'tie';
  let autoA = false;
  let autoB = false;
  for (let attempt = 0; ; attempt++) {
    plusA = plusB = 0;
    // 厄运术：攻击骰直接为 1，不能重掷
    const fa = pb.freeze || pa.proxy !== undefined ? undefined : yield* forcedRoll(g, a, (x) => (baseA + x[0] > baseB + 3.5 ? 1 : -1));
    // 幸运符 / 灌铅骰：攻击骰直接取固定点数
    da = pb.freeze ? [0] : fa !== undefined ? [fa] : pa.fixedRoll && pa.proxy === undefined ? [pa.fixedRoll] : yield* attackRoll(g, a, psychic);
    const dbFlail = pa.proxy === undefined && !pb.freeze && fa === undefined && flail(g, a, pa, da);
    const noB = pa.assassinate || pa.freeze || dbFlail;
    const fb = noB || pb.proxy !== undefined ? undefined : yield* forcedRoll(g, b, (x) => (baseB + x[0] > baseA + 3.5 ? 1 : -1));
    db = noB ? [] : fb !== undefined ? [fb] : pb.fixedRoll && pb.proxy === undefined ? [pb.fixedRoll] : yield* attackRoll(g, b, psychic);
    if (db.length && fb === undefined && pb.proxy === undefined && !pa.freeze && flail(g, b, pb, db)) da.splice(0, da.length, 0);
    // 扩展钩子改写攻击骰（鲜血连枷：2 颗相加、对子自动落败；被俘获的龙：2 颗取高）
    autoA = pa.proxy === undefined && !!da[0] && REG.hooks.some((h) => h.attackDice?.(g, a, da, psychic, b));
    autoB = pb.proxy === undefined && !!db[0] && REG.hooks.some((h) => h.attackDice?.(g, b, db, psychic, a));
    [ta, tb] = tot();
    g.log(`${a.name} ${baseA}+${best(da)}=${ta}　对　${b.name} ${baseB}${db.length ? '+' + best(db) : '（被暗杀）'}=${tb}`, { seat: a.seat });
    // 先攻击方、后防守方决定是否重掷
    for (const [who, dice, base, locked] of [[a, da, baseA, fa !== undefined], [b, db, baseB, fb !== undefined]] as const) {
      [ta, tb] = tot();
      const mine = who === a ? ta : tb;
      const theirs = who === a ? tb : ta;
      if (!dice.length || locked || g.fateToSpend(who) <= 0 || mine > theirs) continue;
      const need = theirs - base + 1;
      const ro = rerollPvpOdds([...dice], base, who === a ? penA : penB, theirs);
      const odds: OddsInfo = { kind: 'reroll', vs: (who === a ? b : a).name, psychic, ...ro.after, approx: true, notes: ['对方之后也可能重掷或迫使你重掷'], now: ro.now };
      const again = yield* g.yesNo(who.seat, `你 ${mine} 对 ${theirs}，要不要花 1 点命运重掷攻击骰？`, '重掷', '接受', [Math.max(0, 7 - need) / 6 - 0.2, 0], { resp: { src: 'rule:fate', name: '命运重掷', stakes: rerollStakes(who, mine, theirs, base) }, odds });
      if (again) {
        g.payFate(who);
        if (!(yield* fateRerollGate(g, who, 'light', who))) {
          const i = dice.indexOf(Math.min(...dice));
          (dice as number[])[i] = yield* rerollDie(g, who, dice[i]);
          (dice as number[])[i] = yield* afterFateReroll(g, who, 'light', who, dice[i], (d) => d);
          g.log(`${who.name} 花 1 点命运重掷：${dice.join('、')}`, { seat: who.seat });
        }
      }
    }
    // 林地：落后的一方可以花 1 点黑暗命运，迫使领先方重掷攻击骰
    [ta, tb] = tot();
    if (ta !== tb) {
      const [lead, trail, dice, locked] = ta > tb ? [a, b, da, fa !== undefined] : [b, a, db, fb !== undefined];
      if (dice.length && dice[0] && !locked && spendDark(trail) > 0 && !(g.s.active === lead.seat && hasObj(lead, 'lucky_coin')) && (yield* g.yesNo(trail.seat, `要不要花 1 点黑暗命运，逼 ${lead.name} 重掷攻击骰？`, '迫使重掷', '不用', [0.4, 0], { resp: { src: 'rule:dark_fate', name: '黑暗命运迫使重掷' } }))) {
        // 天选者没有黑暗命运时花光明命运
        trail.dark = Math.max(0, darkFate(trail) - 1);
        trail.fate--;
        if (!(yield* fateRerollGate(g, trail, 'dark', lead))) {
          const i = dice.indexOf(Math.max(...dice));
          (dice as number[])[i] = g.d6();
          (dice as number[])[i] = yield* afterFateReroll(g, trail, 'dark', lead, dice[i], (d) => d);
          g.log(`${trail.name} 用黑暗命运迫使 ${lead.name} 重掷：${dice.join('、')}`, { seat: trail.seat });
        }
      }
    }
    // 扩展：改攻击骰点数（蛛后的爬蛛、神灯、弯刀）。rate 按能否胜过对手估值
    for (const [who, dice, base, pen, prx] of [[a, da, baseA, penA, pa.proxy], [b, db, baseB, penB, pb.proxy]] as const) {
      if (!dice.length || !dice[0] || prx !== undefined) continue;
      for (const h of REG.hooks) if (h.adjustRoll) {
        [ta, tb] = tot();
        const theirs = who === a ? tb : ta;
        yield* h.adjustRoll(g, who, dice as number[], '攻击骰', (d) => {
          const t = base + Math.max(1, best(d) - pen);
          return t > theirs ? 1 : t === theirs ? 0 : -1;
        }, { psychic, vs: who === a ? b : a });
      }
    }
    // 真理之剑、怒生魔杖、月之咒、荒野之赐：看过双方的攻击骰再改
    for (const [who, mine, theirs, pr] of [[a, da, db, pa], [b, db, da, pb]] as const) {
      if (!mine[0] || pr.proxy !== undefined || !alive(who)) continue;
      const before = tot().join();
      const score = (): [number, number] => {
        const [x, y] = tot();
        return who === a ? [x, y] : [y, x];
      };
      for (const h of REG.hooks) if (h.attackRolled) yield* h.attackRolled(g, who, { mine, theirs, psychic, vs: who === a ? b : a, score });
      if (tot().join() !== before) g.log(`${who.name} 的攻击骰改为 ${mine.join('、')}`, { seat: who.seat });
    }
    [ta, tb] = tot();
    res = ta > tb ? 'win' : ta < tb ? 'lose' : 'tie';
    // 报复术：落败或打平的一方无视结果再打一次（平手时攻击方先决定）
    if (attempt === 0 && alive(a) && alive(b)) {
      let again = false;
      for (const [who, r, pr, opp] of [[a, res, pa, b], [b, flip(res), pb, a]] as const) {
        if (again || r === 'win' || pr.proxy !== undefined) continue;
        for (const h of REG.hooks) if (!again && h.refight) again = yield* h.refight(g, who, r, psychic, opp);
      }
      if (again) continue;
    }
    break;
  }
  // 扫把星等重掷效果可能已经杀死了某一方
  if (!alive(a) || !alive(b)) return;
  for (const h of REG.hooks) if (h.afterAttackRoll) {
    [ta, tb] = tot();
    if (pa.proxy === undefined && da[0]) plusA += yield* h.afterAttackRoll(g, a, ta, tb, psychic, b);
    [ta, tb] = tot();
    if (pb.proxy === undefined && db.length && db[0]) plusB += yield* h.afterAttackRoll(g, b, tb, ta, psychic, a);
  }
  if (!alive(a) || !alive(b)) return;
  [ta, tb] = tot();
  res = ta > tb ? 'win' : ta < tb ? 'lose' : 'tie';
  // 鲜血连枷掷出对子：自动落败（双方都掷出对子算平手）
  if (autoA !== autoB) {
    g.log(`${(autoA ? a : b).name} 的攻击骰掷出对子，自动落败`, { kind: 'warn', seat: (autoA ? a : b).seat });
    res = autoA ? 'lose' : 'win';
  } else if (autoA) res = 'tie';
  // 全身板甲、赏金猎人等改写结果
  // 每一方的钩子看到的 lastFight 都从自己的角度记（含扣除减值后的攻击骰点数：末日之剑掷出 1 自动落败）
  const rollA = pa.proxy === undefined && da[0] ? Math.max(1, best(da) - penA) : 0;
  const rollB = pb.proxy === undefined && db.length && db[0] ? Math.max(1, best(db) - penB) : 0;
  for (const h of REG.hooks) if (h.fightResult) {
    g.s.ext.lastFight = { me: ta, foe: tb, myRoll: rollA, foeRoll: rollB };
    if (pa.proxy === undefined) res = yield* h.fightResult(g, a, res, psychic, b);
    g.s.ext.lastFight = { me: tb, foe: ta, myRoll: rollB, foeRoll: rollA };
    if (pb.proxy === undefined) res = flip(yield* h.fightResult(g, b, flip(res), psychic, a));
  }
  g.s.ext.lastFight = { me: ta, foe: tb };
  for (const [pl, pr] of [[a, pa], [b, pb]] as const) for (const f of pr.used) yield* g.loseFollower(pl, f, '助战后离去');
  const info: FightInfo = {
    psychic,
    a: { name: a.name, base: baseA, roll: da, total: ta, ...(a.char ? { char: a.char } : {}), ...sideExtras(baseA, partsA, da[0] ? pensA : [], plusA ? [{ src: '攻击骰后的加成', n: plusA }] : []) },
    b: { name: b.name, base: baseB, roll: db, total: tb, ...(b.char ? { char: b.char } : {}), ...sideExtras(baseB, partsB, db.length && db[0] ? pensB : [], plusB ? [{ src: '攻击骰后的加成', n: plusB }] : []) },
    result: res === 'evade' ? 'tie' : res,
  };
  // 扩展：战斗分出结果之后（厄运者、勇者）
  const over = function* (r: FightResult): Gen {
    const flip = (x: FightResult): FightResult => (x === 'win' ? 'lose' : x === 'lose' ? 'win' : x);
    for (const h of REG.hooks) if (h.fightOver) {
      yield* h.fightOver(g, a, r, psychic, pa.proxy === undefined && da[0] ? da : []);
      yield* h.fightOver(g, b, flip(r), psychic, pb.proxy === undefined && db[0] ? db : []);
    }
  };
  // 对局统计：双方各记一场
  const tallyBoth = (r: 'win' | 'lose' | 'tie') => {
    noteFight(g.s, a, info.a, info.b, r, false, psychic);
    noteFight(g.s, b, info.b, info.a, r === 'win' ? 'lose' : r === 'lose' ? 'win' : 'tie', false, psychic);
  };
  if (res !== 'win' && res !== 'lose') {
    g.log(`${a.name} 与 ${b.name} 打成平手`, { kind: 'fight', seat: a.seat, fight: info });
    tallyBoth('tie');
    yield* over('tie');
    // 代打的随从打平（友善巨人）
    for (const [pl, pr] of [[a, pa], [b, pb]] as const) if (pr.proxyCard) for (const h of REG.hooks) if (h.proxyResult) yield* h.proxyResult(g, pl, pr.proxyCard, 'tie');
    return;
  }
  const [win, lose] = res === 'win' ? [a, b] : [b, a];
  if ((lose === a ? pa : pb).proxy === undefined && (yield* rescueLoss(g, lose))) {
    g.log(`${a.name} 与 ${b.name} 打成平手`, { kind: 'fight', seat: a.seat, fight: { ...info, result: 'tie' } });
    tallyBoth('tie');
    yield* over('tie');
    return;
  }
  yield* over(res);
  g.log(`${win.name} 战胜了 ${lose.name}`, { kind: 'fight', seat: win.seat, fight: info });
  tallyBoth(res);
  // 屠魔者：在战斗或灵能战斗中落败就离开（与生物战斗时在 settle 里处理）
  if ((lose === a ? pa : pb).proxy === undefined) for (const f of lose.followers.filter((x) => x.id === 'fiend_slayer')) {
    g.log(`${cardName(f.id)}离开了 ${lose.name}`, { seat: lose.seat });
    yield* g.loseFollower(lose, f, '离开');
  }
  if (!psychic) yield* swashbuckle(g, win);
  if (win === a && avenger) {
    const h = a.followers.find((f) => f.id === 'holy_avenger')!;
    yield* g.loseFollower(a, h, '圣复仇者');
    g.gainStr(a, 1);
    yield* g.gainCraft(a, 1);
    g.log('圣复仇者完成了使命，升天而去', { seat: a.seat });
  }
  // 召唤物落败：对方不能领奖；佣兵剑客战死
  const lp = lose === a ? pa : pb;
  if (lp.proxyCard && !(yield* g.killFollower(lose, lp.proxyCard, '代你战死'))) g.log(`${cardName(lp.proxyCard.id)}战死了`, { seat: lose.seat });
  if (lp.proxy !== undefined) return;
  // 佣兵剑客替你赢了：对方只失去 1 条生命
  const wpc = (win === a ? pa : pb).proxyCard;
  if (wpc) {
    if (yield* g.loseLife(lose, 1, `败给 ${win.name} 的${cardName(wpc.id)}`, { armour: !psychic, fight: true, psychic })) yield* warhorseLeaves(g, lose);
    // 代打的随从赢了（友善巨人：抛弃在所在格）
    for (const h of REG.hooks) if (h.proxyResult) yield* h.proxyResult(g, win, wpc, 'win');
    return;
  }
  for (const h of REG.hooks) if (h.beforeReward && (yield* h.beforeReward(g, win, lose, psychic))) return;
  yield* claimReward(g, win, lose, psychic, win === a && pa.assassinate);
}

/** 战马：在战斗或灵能战斗中失去生命，必须弃掉（角色对角色） */
function* warhorseLeaves(g: Game, p: Player): Gen {
  for (const f of p.followers.filter((x) => kindOf(x.id) === 'warhorse')) {
    g.log(`${cardName(f.id)}离开了 ${p.name}`, { seat: p.seat });
    yield* g.loseFollower(p, f, '离开');
  }
}

function* claimReward(g: Game, win: Player, lose: Player, psychic: boolean, assassinated: boolean): Gen {
  // 金像：败者必须交出金像，代替普通奖励
  const statue = lose.objects.find((o) => o.id === 'golden_statue');
  if (statue) {
    yield* g.takeFrom(win, lose, statue);
    return;
  }
  // 谕令王冠上的对决只看谁先倒下：抢东西没有意义（两边来回抢护符会让对局永远结束不了）
  const opts: Option[] = [{ v: 'life', label: `让 ${lose.name} 失去 1 条生命`, rate: lose.lives <= 1 || win.space === 'crown' ? 2 : 0.4 }];
  const jester = win.followers.find((f) => f.id === 'jester' || f.id === 'spirit_of_vengeance');
  if (jester) opts.push({ v: 'jester', label: `把${cardName(jester.id)}塞给 ${lose.name}`, rate: 0.6 });
  // 角斗士战败：胜者还可以杀死一名参战的随从
  if (!psychic && isChar(lose, 'gladiator') && lose.followers.length && (yield* g.yesNo(win.seat, `角斗士的随从也参战了：要不要再杀死他 1 名随从？`, '杀死', '不杀', [0.4, 0], { resp: { src: 'char:gladiator' } }))) {
    const v = yield* g.ask(win.seat, 'target', '杀死哪名随从？', lose.followers.map((f) => ({ v: String(f.uid), label: cardName(f.id) })));
    const f = lose.followers.find((x) => String(x.uid) === v)!;
    if (!(yield* g.fetchSave(lose, `被 ${win.name} 杀死${cardName(f.id)}`, cardWorth(f))) && !(yield* g.killFollower(lose, f, `${win.name} 杀死`))) g.log(`${win.name} 杀死了 ${lose.name} 的${cardName(f.id)}`, { seat: win.seat });
    yield* g.fixObjects(lose);
    yield* g.fixSpells(lose);
  }
  if (!assassinated) {
    if (lose.gold > 0) opts.push({ v: 'gold', label: '拿走 1 金币', rate: 0.2 });
    // 无赖（高地）：选择拿金币时可以改为拿走他的全部金币
    if (lose.gold > 1 && isChar(win, 'rogue')) opts.push({ v: 'allgold', label: `无赖：拿走他的全部 ${lose.gold} 金币`, rate: 0.2 + lose.gold * 0.1 });
    for (const o of lose.objects.filter((x) => !protectedObj(x))) opts.push({ v: String(o.uid), label: `拿走【${cardName(o.id)}】`, rate: kindOf(o.id) === 'talisman' ? 0.9 : 0.35 });
  }
  // 温迪戈之嚎：胜者必须夺命，然后嚎叫平息
  const howl = !!g.s.ext.wendigo;
  if (howl) delete g.s.ext.wendigo;
  const v = howl ? 'life' : yield* g.ask(win.seat, 'reward', '你赢了，选一项奖励', opts);
  if (v === 'jester') {
    win.followers = win.followers.filter((f) => f !== jester);
    lose.followers.push(jester!);
    g.log(`${win.name} 把${cardName(jester!.id)}塞给了 ${lose.name}`, { seat: win.seat });
    return;
  }
  if (v === 'life') {
    const before = g.s.spaces[lose.space].cards.length;
    // 战斧：被战斧击败的角色不能用盔甲抵挡
    const lost = yield* g.loseLife(lose, 1, `败给 ${win.name}`, { armour: !psychic && !hasObj(win, 'battle_axe') && !hasObj(win, 'rage_talon'), fight: true, psychic });
    if (lost > 0) {
      if ((!psychic && hasObj(win, 'frostbite')) || (psychic && hasObj(win, 'ice_fang'))) {
        lose.miss++;
        g.log(`${lose.name} 被冻伤，失去下一回合`, { seat: lose.seat });
      }
      if (psychic && isChar(win, 'ghoul')) g.gainLife(win, 1);
      // 符文剑：本场实际用上了它（武僧、牧师之类不能用武器的不算）
      else if (!psychic && runeswordUsable(g, win, {})) g.gainLife(win, 1);
      // 窃命刃：战斗中击败角色并让他失去生命，获得 1 点命运
      if (!psychic && hasObj(win, 'fate_stealer') && magicUsable(g.s, {}, win)) g.gainFate(win, 1);
      // 战马：在战斗或灵能战斗中失去生命就离开
      yield* warhorseLeaves(g, lose);
      if (win.quest) win.quest.lifeTaken = true;
      for (const h of REG.hooks) if (h.afterVictory) yield* h.afterVictory(g, win, lose);
    }
    // 对方阵亡：胜者可以拿走他留下的任何东西
    if (!alive(lose)) {
      const st = g.s.spaces[lose.space];
      const dropped = st.cards.slice(before);
      for (;;) {
        const left = dropped.filter((c) => st.cards.includes(c) && !win.ditched.includes(c.uid) && canOwn(win, c.id) && !(CARD[c.id].type === 'follower' && hasFol(win, 'cursed_by_a_hag')));
        const o: Option[] = left.map((c) => ({ v: String(c.uid), label: `${takeWord(c.id)}【${cardName(c.id)}】`, rate: 0.4 }));
        if (st.gold > 0) o.push({ v: 'gold', label: `拿走 ${st.gold} 金币`, rate: 0.5 });
        if (!o.length) break;
        o.push({ v: 'done', label: '拿完了', rate: 0 });
        const pick = yield* g.ask(win.seat, 'take', `${lose.name} 阵亡了，拿走他的东西`, o);
        if (pick === 'done') break;
        if (pick === 'gold') {
          g.gainGold(win, st.gold);
          st.gold = 0;
          continue;
        }
        const c = left.find((x) => String(x.uid) === pick)!;
        st.cards = st.cards.filter((x) => x !== c);
        yield* g.give(win, c);
      }
    }
    return;
  }
  if (v === 'gold') {
    lose.gold--;
    win.gold++;
    g.log(`${win.name} 拿走 ${lose.name} 1 金币`, { seat: win.seat });
    return;
  }
  if (v === 'allgold') {
    const n = lose.gold;
    lose.gold = 0;
    win.gold += n;
    g.log(`${win.name} 拿走 ${lose.name} 全部 ${n} 金币`, { seat: win.seat });
    return;
  }
  const o = lose.objects.find((x) => String(x.uid) === v)!;
  yield* g.takeFrom(win, lose, o);
}

export const enemyValue = (c: CardInst) => CARD[c.id].str ?? CARD[c.id].craft ?? 0;
const itemRate = (id: string) => (kindOf(id) === 'talisman' ? 1 : CARD[id]?.type === 'magic' ? 0.6 : 0.3);
export const spaceKind = (id: string) => SPACE[id].kind;
export { charDef };
