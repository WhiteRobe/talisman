// 属性计算：力量、智力、携带上限、法术上限。只读，不改状态。
import { CARD, CATACLYSM_SPACES, CHARACTER, CURSED, DRAGON_REALM_SPACES, FIRELANDS_TERRAIN_KIND, HARBINGER_TERRAIN_KIND, SPACE, SPACES } from '../data';

const REALM: Record<string, SpaceDef> = Object.fromEntries(DRAGON_REALM_SPACES.map((x) => [x.id, x]));
const CX: Record<string, SpaceDef> = Object.fromEntries(CATACLYSM_SPACES.map((x) => [x.id, x]));
import type { CardInst, GameState, Player } from './types';
import type { CardMods, SpaceDef } from '../data/types';

/** 卡牌的“种类”：购买牌 p_sword、扩展里的重印 sword_r / sword_d、宝藏 talisman_t 都与基础版同效 */
export const kindOf = (id: string) => {
  if (id === 'talisman_card') return 'talisman';
  let k = id.startsWith('p_') ? id.slice(2) : id;
  // 高地冒险牌堆里的复本（earth_elemental_adv、rune_gate_h_adv）
  if (k.endsWith('_adv')) k = k.slice(0, -4);
  // 冰霜之地的复本（bag_of_gold_f……）用 _f
  if (/_(r|d|t|c|h|w|s|b|x|v|g|n|e|u|k|f)$/.test(k)) k = k.slice(0, -2);
  return k;
};
export const has = (list: CardInst[], id: string) => list.some((c) => c.id === id || kindOf(c.id) === id);
export const hasObj = (p: Player, id: string) => has(p.objects, id);
export const hasFol = (p: Player, id: string) => has(p.followers, id);

export const charDef = (p: Player) => (p.char ? CHARACTER[p.char] : null);
/** 不能使用任何盔甲的角色（武僧、牛头人、古橡）：盔甲、灵能战斗的盔甲（护法头盔、镜盾）、信仰之盾、全身板甲都不能用 */
export const noArmourChar = (p: Player) => isChar(p, 'monk') || isChar(p, 'minotaur') || isChar(p, 'ancient_oak');
/** 先驱者：受诅咒的物品 / 随从（必须拿取、不能抛弃） */
export const isCursed = (id: string) => !!CARD[id]?.text.startsWith(CURSED);
/** 灵体或亡灵 */
export const isUndeadOrSpirit = (id: string) => CARD[id]?.sub === 'spirit' || CARD[id]?.sub === 'undead';
/** 战利品兑换时一张战利品值几点：复仇幽魂每张 -1；躁动的亡者让灵体和亡灵 +1 */
export function trophyPoints(s: GameState, p: Player, c: CardInst, kind: 'str' | 'craft'): number {
  const d = CARD[c.id];
  let n = (kind === 'str' ? d.str : d.craft) ?? 0;
  if (topOmen(s, p) === 'omen_restless_dead' && isUndeadOrSpirit(c.id)) n += 1;
  n -= p.trophies.filter((t) => t.id === 'vengeful_ghosts').length;
  return Math.max(0, n);
}
/** 先驱者：预兆牌堆最上面的预兆（黑色星盘的持有者无视它） */
export const topOmen = (s: GameState, p?: Player): string | null => {
  const id = (s.ext.omens as string[] | undefined)?.[0] ?? null;
  return id && p && p.objects.some((o) => o.id === 'black_astrolabe') ? null : id;
};
export const isChar = (p: Player, id: string) => p.char === id && p.toad === 0;
export const alive = (p: Player) => !p.out && p.char !== null;
export const regionOf = (space: string) => SPACE[space].region;

export interface StatCtx {
  battle?: boolean;
  /** 灵能战斗：加上灵能加成（武器、灵能水晶等） */
  psychic?: boolean;
  vsDragon?: boolean;
  vsSpirit?: boolean;
  /** 正在遭遇诅咒林地：物品和魔法物品的加成都不算 */
  glade?: boolean;
  /** 本场战斗额外加成（心灵冲击、雇佣兵、复活的随从等） */
  extra?: number;
  /** 只计魔法武器 */
  magicWeaponsOnly?: boolean;
  /** 与禁止物品 / 随从 / 武器的敌人交战（克雷尔、布卡、龙亡灵）：这些加成不算 */
  noObjects?: boolean;
  noFollowers?: boolean;
  noWeapons?: boolean;
}

/** 魔法物品当前是否可用（毁灭魔法 / 诅咒林地） */
/** 魔法物品此刻能不能用。who：魔法物品的主人——魔法护壳里的角色不能用魔法物品 */
export function magicUsable(s: GameState, ctx: StatCtx = {}, who?: Player) {
  // 魔法凋零（大灾变事件）：几轮之内不能用魔法物品
  return s.destroyMagic === null && !ctx.glade && !(((s.ext.deadMagic as number | undefined) ?? 0) > s.round) && !who?.shell;
}

/** 当前生效的物品 / 随从加成（武器另算） */
function activeMods(s: GameState, p: Player, ctx: StatCtx, weapons: boolean): CardMods[] {
  return activeModsSrc(s, p, ctx, weapons).map((x) => x.mods);
}

/** 同 activeMods，但带上加成来自哪张牌（战斗明细用） */
function activeModsSrc(s: GameState, p: Player, ctx: StatCtx, weapons: boolean): { id: string; mods: CardMods }[] {
  const out: { id: string; mods: CardMods }[] = [];
  const magic = magicUsable(s, ctx, p);
  // 工匠的自动随从：仍按物品计算加成
  if (!ctx.glade && !ctx.noObjects) for (const o of [...p.objects, ...p.followers.filter((f) => f.auto && CARD[f.id]?.type !== 'enemy')]) {
    const d = CARD[o.id];
    if (!d?.mods || (d.sub === 'weapon') !== weapons) continue;
    if (d.type === 'magic' && !magic) continue;
    if (weapons && ctx.magicWeaponsOnly && d.type !== 'magic' && !o.enchanted) continue;
    out.push({ id: o.id, mods: o.enchanted && weapons ? { ...d.mods, battle: (d.mods.battle ?? 0) + 1 } : d.mods });
  }
  // 林地：路途牌（法师之途、战士之途、重负之途……）和天命牌的固定加成
  if (!weapons) for (const id of [p.path, ...destiniesOf(p), ...(p.rewards ?? [])]) {
    const m = id ? CARD[id]?.mods : undefined;
    if (m) out.push({ id: id!, mods: m });
  }
  if (!weapons && !ctx.noFollowers) for (const f of p.followers) {
    const d = CARD[f.id];
    if (d?.mods && !f.raised && !f.charmed && !f.auto) out.push({ id: f.id, mods: d.mods });
  }
  return out;
}

const sum = (list: CardMods[], f: (m: CardMods) => number | undefined) => list.reduce((a, m) => a + (f(m) ?? 0), 0);

/** 当前武器加成（自动挑最好的；战士可用两件） */
export function weaponBonus(s: GameState, p: Player, ctx: StatCtx): number {
  return weaponPicks(s, p, ctx).reduce((a, w) => a + w.n, 0);
}

/** 实际计入的武器及其加成（同 weaponBonus 的挑法） */
export function weaponPicks(s: GameState, p: Player, ctx: StatCtx): { id: string; n: number }[] {
  if (ctx.glade || ctx.noObjects || ctx.noWeapons || isChar(p, 'monk') || isChar(p, 'priest') || isChar(p, 'ancient_oak')) return [];
  const vals = activeModsSrc(s, p, ctx, true).map(({ id, mods: m }) => ({ id, n: ctx.psychic
    ? (m.psychic ?? 0) + (ctx.vsSpirit ? m.vsSpirit ?? 0 : 0)
    : (m.battle ?? 0) + (ctx.vsDragon ? m.vsDragon ?? 0 : 0) })).filter((v) => v.n > 0);
  vals.sort((a, b) => b.n - a.n);
  const n = isChar(p, 'warrior') || isChar(p, 'dervish') ? 2 : 1;
  return vals.slice(0, n);
}

/** 血月屠狼者：白天力量 +2、夜晚智力 +2（常驻属性） */
const wolfSlayer = (s: GameState, p: Player, ctx: StatCtx, stat: 'str' | 'craft') =>
  hasFol(p, 'wolf_slayer') && !ctx.noFollowers && s.options.packs.includes('blood_moon') && !!s.ext.night === (stat === 'craft') ? 2 : 0;

export function strength(s: GameState, p: Player, ctx: StatCtx = {}): number {
  const c = charDef(p);
  if (!c) return 0;
  if (p.toad > 0) return 1 + p.tStr + (ctx.extra ?? 0);
  // 龙镯：力量视为 7，不计任何加成
  if (p.objects.some((o) => o.id === 'dragon_bracelet') && magicUsable(s, ctx, p) && !ctx.noObjects) return 7 + (ctx.extra ?? 0);
  const mods = activeMods(s, p, ctx, false);
  // 附身者：力量 = 当前生命
  let n = (isChar(p, 'possessed') ? p.lives : c.str) + p.str + sum(mods, (m) => m.str) + p.potion + (isChar(p, 'elementalist') && s.ext[`elem${p.seat}`] === 'str' ? 4 : 0)
    + (isChar(p, 'ancient_oak') ? p.tokens?.growthRed ?? 0 : 0) + (hasFol(p, 'leanan') && bound(p) === 'dark' && !ctx.noFollowers ? 2 : 0)
    + cxTalismanParts(s, p, ctx, 'str').reduce((a, x) => a + x.n, 0) + wolfSlayer(s, p, ctx, 'str');
  if (ctx.battle) {
    n += weaponBonus(s, p, ctx) + sum(mods, (m) => m.battle);
    if (isChar(p, 'monk')) n += c.craft;
    if (hasFol(p, 'warhorse') && !ctx.noFollowers) n += c.craft;
    // 隧道斗士：在地下城里额外 +2；角斗士：每名（非蟾蜍时的）随从 +1
    if (hasFol(p, 'tunnel_fighter') && p.space.startsWith('d') && !ctx.noFollowers) n += 2;
    // 复仇誓约：在地下城中战斗时 +2
    if (hasObj(p, 'oaths_of_vengeance') && p.space.startsWith('d') && !ctx.glade && !ctx.noObjects) n += 2;
    if (isChar(p, 'gladiator') && !ctx.noFollowers) n += p.followers.filter((f) => !f.raised).length;
    n += ctx.extra ?? 0;
  }
  return n;
}

export function craft(s: GameState, p: Player, ctx: StatCtx = {}): number {
  const c = charDef(p);
  if (!c) return 0;
  if (p.toad > 0) return 1 + p.tCraft + (ctx.extra ?? 0);
  const mods = activeMods(s, p, ctx, false);
  // 天界使者：智力 = 当前命运
  let n = (isChar(p, 'celestial') ? p.fate : c.craft) + p.craft + sum(mods, (m) => m.craft) + (p.boostCraft ?? 0) + (isChar(p, 'elementalist') && s.ext[`elem${p.seat}`] === 'craft' ? 4 : 0)
    + (isChar(p, 'ancient_oak') ? p.tokens?.growthBlue ?? 0 : 0) + (hasFol(p, 'leanan') && bound(p) === 'light' && !ctx.noFollowers ? 2 : 0)
    + cxTalismanParts(s, p, ctx, 'craft').reduce((a, x) => a + x.n, 0) + wolfSlayer(s, p, ctx, 'craft');
  if (ctx.psychic) n += weaponBonus(s, p, ctx) + sum(mods, (m) => (m.psychic ?? 0) + (ctx.vsSpirit ? m.vsSpirit ?? 0 : 0));
  // 复仇誓约：在地下城中进行灵能战斗时 +2
  if (ctx.psychic && hasObj(p, 'oaths_of_vengeance') && p.space.startsWith('d') && !ctx.glade && !ctx.noObjects) n += 2;
  return n + (ctx.extra ?? 0);
}

/**
 * 大灾变的护符给的属性（卡面写的是“力量 / 智力 +N”，不只是战斗加成）：力量 / 智慧护符在中域、内域 +2，
 * 不朽护符在有角色站在谕令王冠上时力量、智力各 +5，唯一护符结局里的唯一护符各 +2。魔法物品不能用时（毁灭魔法、诅咒林地、魔法凋零）不算。
 */
function cxTalismanParts(s: GameState, p: Player, ctx: StatCtx, kind: 'str' | 'craft'): StatPart[] {
  const one = s.ext.oneTalisman as string | undefined;
  if ((!s.options.packs.includes('cataclysm') && !one) || ctx.noObjects || !magicUsable(s, ctx, p)) return [];
  const own = (id: string) => p.objects.some((o) => o.id === id);
  const r = SPACE[p.space]?.region;
  const midIn = r === 'middle' || r === 'inner' || r === 'crown';
  const out: StatPart[] = [];
  const add = (id: string, n: number) => out.push({ src: cardLabel(id), n, card: id });
  if (midIn && own(kind === 'str' ? 'talisman_of_power' : 'talisman_of_wisdom')) add(kind === 'str' ? 'talisman_of_power' : 'talisman_of_wisdom', 2);
  if (own('ageless_talisman') && s.players.some((q) => alive(q) && q.space === 'crown')) add('ageless_talisman', 5);
  if (one && own(one)) out.push({ src: `唯一护符（${cardLabel(one)}）`, n: 2, card: one });
  return out;
}

/** 属性 / 攻击点数的一项来源（界面上的“为什么”明细） */
export interface StatPart {
  src: string;
  n: number;
  /** 来源卡牌（界面可以悬停看卡） */
  card?: string;
}

const cardLabel = (id: string) => CARD[id]?.name ?? id;
/** 把同一来源的加成合并、去掉 0 */
function tidy(list: StatPart[]): StatPart[] {
  const out: StatPart[] = [];
  for (const x of list) {
    if (!x.n) continue;
    const same = out.find((y) => y.src === x.src && y.card === x.card);
    if (same) same.n += x.n;
    else out.push({ ...x });
  }
  return out;
}
const modParts = (list: { id: string; mods: CardMods }[], f: (m: CardMods) => number | undefined): StatPart[] =>
  list.map(({ id, mods }) => ({ src: cardLabel(id), n: f(mods) ?? 0, card: id }));

/** strength() 的逐项明细：各项之和恒等于 strength(s, p, ctx)（测试保证） */
export function strengthParts(s: GameState, p: Player, ctx: StatCtx = {}): StatPart[] {
  const c = charDef(p);
  if (!c) return [];
  const extra: StatPart = { src: '本场加成', n: ctx.extra ?? 0 };
  if (p.toad > 0) return tidy([{ src: '蟾蜍', n: 1 }, { src: '力量标记', n: p.tStr }, extra]);
  const bracelet = p.objects.find((o) => o.id === 'dragon_bracelet');
  if (bracelet && magicUsable(s, ctx, p) && !ctx.noObjects) return tidy([{ src: `${cardLabel(bracelet.id)}（力量视为 7）`, n: 7, card: bracelet.id }, extra]);
  const mods = activeModsSrc(s, p, ctx, false);
  const out: StatPart[] = [
    isChar(p, 'possessed') ? { src: '附身者（力量 = 生命）', n: p.lives } : { src: '基础', n: c.str },
    { src: '力量标记', n: p.str },
    ...modParts(mods, (m) => m.str),
    { src: '力量药水', n: p.potion },
    { src: '元素之力', n: isChar(p, 'elementalist') && s.ext[`elem${p.seat}`] === 'str' ? 4 : 0 },
    { src: '生长标记', n: isChar(p, 'ancient_oak') ? p.tokens?.growthRed ?? 0 : 0 },
    { src: cardLabel('leanan'), n: hasFol(p, 'leanan') && bound(p) === 'dark' && !ctx.noFollowers ? 2 : 0, card: 'leanan' },
    ...cxTalismanParts(s, p, ctx, 'str'),
    { src: cardLabel('wolf_slayer'), n: wolfSlayer(s, p, ctx, 'str'), card: 'wolf_slayer' },
  ];
  if (ctx.battle) {
    out.push(...weaponPicks(s, p, ctx).map((w) => ({ src: cardLabel(w.id), n: w.n, card: w.id })));
    out.push(...modParts(mods, (m) => m.battle));
    if (isChar(p, 'monk')) out.push({ src: '武僧（加上智力）', n: c.craft });
    if (hasFol(p, 'warhorse') && !ctx.noFollowers) out.push({ src: cardLabel('warhorse'), n: c.craft, card: 'warhorse' });
    if (hasFol(p, 'tunnel_fighter') && p.space.startsWith('d') && !ctx.noFollowers) out.push({ src: cardLabel('tunnel_fighter'), n: 2, card: 'tunnel_fighter' });
    if (hasObj(p, 'oaths_of_vengeance') && p.space.startsWith('d') && !ctx.glade && !ctx.noObjects) out.push({ src: cardLabel('oaths_of_vengeance'), n: 2, card: 'oaths_of_vengeance' });
    if (isChar(p, 'gladiator') && !ctx.noFollowers) out.push({ src: '角斗士（每名随从 +1）', n: p.followers.filter((f) => !f.raised).length });
    out.push(extra);
  }
  return tidy(out);
}

/** craft() 的逐项明细：各项之和恒等于 craft(s, p, ctx) */
export function craftParts(s: GameState, p: Player, ctx: StatCtx = {}): StatPart[] {
  const c = charDef(p);
  if (!c) return [];
  const extra: StatPart = { src: '本场加成', n: ctx.extra ?? 0 };
  if (p.toad > 0) return tidy([{ src: '蟾蜍', n: 1 }, { src: '智力标记', n: p.tCraft }, extra]);
  const mods = activeModsSrc(s, p, ctx, false);
  const out: StatPart[] = [
    isChar(p, 'celestial') ? { src: '天界使者（智力 = 命运）', n: p.fate } : { src: '基础', n: c.craft },
    { src: '智力标记', n: p.craft },
    ...modParts(mods, (m) => m.craft),
    { src: '盛怒药剂', n: p.boostCraft ?? 0 },
    { src: '元素之力', n: isChar(p, 'elementalist') && s.ext[`elem${p.seat}`] === 'craft' ? 4 : 0 },
    { src: '生长标记', n: isChar(p, 'ancient_oak') ? p.tokens?.growthBlue ?? 0 : 0 },
    { src: cardLabel('leanan'), n: hasFol(p, 'leanan') && bound(p) === 'light' && !ctx.noFollowers ? 2 : 0, card: 'leanan' },
    ...cxTalismanParts(s, p, ctx, 'craft'),
    { src: cardLabel('wolf_slayer'), n: wolfSlayer(s, p, ctx, 'craft'), card: 'wolf_slayer' },
  ];
  if (ctx.psychic) {
    out.push(...weaponPicks(s, p, ctx).map((w) => ({ src: cardLabel(w.id), n: w.n, card: w.id })));
    out.push(...modParts(mods, (m) => (m.psychic ?? 0) + (ctx.vsSpirit ? m.vsSpirit ?? 0 : 0)));
    if (hasObj(p, 'oaths_of_vengeance') && p.space.startsWith('d') && !ctx.glade && !ctx.noObjects) out.push({ src: cardLabel('oaths_of_vengeance'), n: 2, card: 'oaths_of_vengeance' });
  }
  out.push(extra);
  return tidy(out);
}

/** 印刷的智力值（武僧、心灵冲击用） */
export const craftValue = (p: Player) => charDef(p)?.craft ?? 0;
/** 林地：天命（含利亚法尔之石、宿命之途上的）、生长标记、缚灵之书、翠绿护符对生命值 / 命运值的加成 */
export const destiniesOf = (p: Player): string[] => [
  ...(p.destinies ?? []),
  ...(p.pathDestiny ? [p.pathDestiny] : []),
  ...p.objects.filter((o) => o.id === 'stone_of_lia_fal' && o.held?.length).map((o) => o.held![0]),
];
/** 禁忌典籍：每有 1 个法术，生命值和命运值 -1（最低为 1） */
const tomeMinus = (p: Player) => (p.objects.some((o) => o.id === 'forbidden_tome') ? p.spells.length : 0);
export const lifeValue = (p: Player) => {
  const c = charDef(p);
  if (!c) return 0;
  // 冥府之钥：拿到时按游戏中的角色数记在牌上（每名 +2）
  const n = lifeValueRaw(p, c.life) + p.objects.filter((o) => o.id === 'key_to_hades').reduce((a, o) => a + (o.n ?? 0), 0);
  return tomeMinus(p) ? Math.max(1, n - tomeMinus(p)) : n;
};
const lifeValueRaw = (p: Player, life: number) => {
  return life + (p.rewards?.includes('qr_ironskin_charm') ? 1 : 0) + destiniesOf(p).filter((d) => d === 'the_blessed' || d === 'the_immortal').length
    + (isChar(p, 'ancient_oak') ? (p.tokens?.growthRed ?? 0) + (p.tokens?.growthBlue ?? 0) : 0)
    + (p.objects.some((o) => o.id === 'verdant_talisman') ? 1 : 0)
    + p.objects.filter((o) => o.id === 'book_of_binding').reduce((a, o) => a + (o.held?.filter((x) => x === 'dark').length ?? 0), 0);
};
export const fateValue = (p: Player) => {
  const c = charDef(p);
  if (!c) return 0;
  const n = fateValueRaw(p, c.fate);
  return tomeMinus(p) ? Math.max(1, n - tomeMinus(p)) : n;
};
const fateValueRaw = (p: Player, fate: number) => {
  return fate + (p.rewards?.includes('qr_good_luck_knot') ? 1 : 0) + destiniesOf(p).length + (p.objects.some((o) => o.id === 'verdant_talisman') ? 1 : 0)
    + p.objects.filter((o) => o.id === 'book_of_binding').reduce((a, o) => a + (o.held?.filter((x) => x === 'dark').length ?? 0), 0);
};

/** 林地：光明 / 黑暗命运与命运归属 */
export const darkFate = (p: Player) => Math.min(p.dark ?? 0, p.fate);
export const lightFate = (p: Player) => p.fate - darkFate(p);
/** 此刻不能花命运（焦枯荒原、命运弄人、伪先知） */
export const fateBlocked = (p: Player) => SPACE[p.space]?.kind === 'blasted_heath' || !!p.noFate || hasFol(p, 'false_prophet');
/** 此刻能花费的光明 / 黑暗命运（焦枯荒原上不能花） */
// 天选者（天命）：光明、黑暗命运可以互相当作对方花费
export const spendLight = (p: Player) => (fateBlocked(p) ? 0 : destiniesOf(p).includes('the_fated') ? p.fate : lightFate(p));
export const spendDark = (p: Player) => (fateBlocked(p) ? 0 : destiniesOf(p).includes('the_fated') ? p.fate : darkFate(p));
export type Bound = 'light' | 'dark' | 'unbound' | 'fateless';
export function bound(p: Player): Bound {
  if (p.fate <= 0) return 'fateless';
  const d = darkFate(p);
  const l = p.fate - d;
  return l > d ? 'light' : d > l ? 'dark' : 'unbound';
}

export function spellLimit(s: GameState, p: Player, ctx: StatCtx = {}): number {
  if (p.toad > 0) return p.spells.length; // 蟾蜍保留原有法术，但不能获得
  if (isChar(p, 'barbarian')) return 0; // 野蛮人不能拥有法术
  const c = craft(s, p, ctx);
  let n = c <= 2 ? 0 : c === 3 ? 1 : c <= 5 ? 2 : 3;
  if (isChar(p, 'prophetess') || isChar(p, 'wizard') || hasFol(p, 'glitter')) n = Math.max(n, 1);
  // 图腾杖、法术指环：多持有 1 个法术
  if (p.objects.some((o) => o.id === 'totem_staff' || o.id === 'spell_ring') && magicUsable(s, {}, p)) n += 1;
  for (const o of p.objects) if (o.id === 'book_of_binding') n += o.held?.filter((x) => x === 'light').length ?? 0;
  // 先驱者：星辰连珠一套预兆改变法术上限
  const om = topOmen(s, p);
  if (om === 'omen_world_without_magic') return 0;
  n += ({ omen_the_conjunction: 1, omen_mysterious_knowledge: 1, omen_power_overwhelming: 2, omen_arcane_feedback: 2, omen_burnt_away: 1, omen_fleeting_magic: -1 } as Record<string, number>)[om ?? ''] ?? 0;
  return Math.max(0, n);
}

/** 暗袋本身和袋里的物品不占携带上限，也不能被抢走 */
export const protectedObj = (c: CardInst) => c.id === 'concealed_pouch' || c.id === 'bag_of_carrying' || c.id === 'bag_of_holding' || !!c.pouched;
/** 城市的饰品（Trinket）：不占携带上限 */
export const isTrinket = (id: string) => !!CARD[id]?.text.includes('【饰品】');
/** 占携带上限的物品数 */
export const objectLoad = (p: Player) => {
  // 蒸汽车（大灾变）：卡面写明不计入携带上限
  const n = p.objects.filter((o) => o.id === 'bag_of_carrying' || o.id === 'bag_of_holding' || o.id === 'steam_wagon' || isTrinket(o.id) ? false : !protectedObj(o)).length;
  // 苦行僧：1 件武器不占携带上限
  return isChar(p, 'dervish') && p.objects.some((o) => CARD[o.id]?.sub === 'weapon') ? n - 1 : n;
};
/** 火焰之地：格子上盖了地形牌时，按地形牌对应的格子类型结算（名字、文字、抽牌数都换掉） */
// 先驱者：与版图格不同名的地形牌（不毛之地、陨坑……）以地形牌 id 作为格子种类，效果登记在 REG.space
export function spaceAt(s: GameState, id: string): SpaceDef {
  // 龙之国度覆盖板：内域各格换成龙之国度的格子
  if (s.ext.dragonOverlay === 'realm' && REALM[id]) return REALM[id];
  // 大灾变：整块主版图换成大灾变版图（同 id 同位置）
  const sp = (s.options.packs.includes('cataclysm') && CX[id]) || SPACE[id];
  const t = (s.ext.terrain as Record<string, string> | undefined)?.[id];
  if (!t) return sp;
  const kind = FIRELANDS_TERRAIN_KIND[t] ?? HARBINGER_TERRAIN_KIND[t];
  if (!kind) return CARD[t] ? { ...sp, kind: t, name: CARD[t].name, text: CARD[t].text, draw: undefined } : sp;
  const base = SPACES.find((x) => x.pack === 'base' && x.kind === kind) ?? SPACES.find((x) => x.kind === kind);
  return base ? { ...sp, kind, name: base.name, text: base.text, draw: base.draw } : sp;
}

export function capacity(p: Player): number {
  // 拾荒者：可以携带任意件物品
  if (isChar(p, 'scavenger')) return 99;
  // 发条柜作为随从时多带 4 件（工匠的自动随从没有能力）；林地路途（重负之途 -2、贪婪之途 +2）
  // 蝇群（战利品）：携带上限 -1
  return 4 - p.trophies.filter((t) => t.id === 'swarm_of_flies').length + (p.path ? CARD[p.path]?.mods?.capacity ?? 0 : 0) + [...p.followers, ...p.objects].reduce((a, f) => a + (CARD[f.id]?.mods?.capacity ?? 0) + (f.id === 'clockwork_cabinet' && !f.auto ? 4 : 0), 0);
}

export function canOwn(p: Player, id: string): boolean {
  const f = CARD[id]?.mods?.forbid;
  if (f && f === p.align) return false;
  // 林地物品的持有条件
  if (id === 'scales_of_balance' || id === 'staff_of_balance') return p.align === 'neutral';
  if (id === 'lughs_cloak') return (charDef(p)?.craft ?? 0) + p.craft >= 5;
  if (id === 'nuadus_torc') return (charDef(p)?.str ?? 0) + p.str >= 5;
  if (id === 'sword_of_destiny') return destiniesOf(p).length > 0;
  // 圣池誓约随从：只有持有任务时才会加入
  if (id === 'oathsworn_guide' || id === 'oathsworn_oracle') return !!(p.quest || p.moreQuests?.length);
  return true;
}

/**
 * 按座位计时的效果（暴风雪、毁灭魔法、屏障、预言……）在谁的回合结算：那名玩家已出局、不再有回合时，
 * 改由他之后第一个还在局里的玩家（也就是原本紧接着他行动的人）
 */
export const timerSeat = (s: GameState, seat: number): number => {
  const n = s.players.length;
  for (let k = 0; k < n; k++) if (!s.players[(seat + k) % n].out) return (seat + k) % n;
  return seat;
};

export const hasTalisman = (p: Player) => p.objects.some((o) => isTalismanId(o.id));
/** 这张牌算不算护符 */
export const isTalismanId = (id: string) => kindOf(id) === 'talisman' || id === 'verdant_talisman' || id === 'stygian_talisman' || id === 'ageless_talisman' || id === 'eternal_talisman'
  // 大灾变的护符牌（伪护符不算）
  || (CARD[id]?.deck === 'talisman' && id !== 'false_talisman');

/** 护身符（Amulet）：不能施法，也不受法术影响（谕令术除外） */
/** 护身符 / 魔法护壳：不能施法，也不受法术影响（谕令术除外） */
export const hasAmulet = (s: GameState, p: Player) => (hasObj(p, 'amulet') && magicUsable(s, {}, p)) || !!p.shell || p.path === 'runebound_path' || isChar(p, 'barbarian');
/** 法术对他无效（谕令术除外）：护身符类，以及在内域持有咒缚护符（大灾变；仍然可以自己施法） */
export const spellImmune = (s: GameState, p: Player) => hasAmulet(s, p)
  || (p.objects.some((o) => o.id === 'spellbound_talisman') && magicUsable(s, {}, p) && ['inner', 'crown'].includes(SPACE[p.space]?.region));

export function canEvadeIn(p: Player): string | null {
  const sp = SPACE[p.space];
  if (!sp) return null;
  if (sp.kind === 'woods' && (isChar(p, 'elf') || hasFol(p, 'pixie'))) return isChar(p, 'elf') ? '精灵在树林中' : '小精灵相助';
  if (sp.kind === 'hills' && (isChar(p, 'dwarf') || hasFol(p, 'gnome'))) return isChar(p, 'dwarf') ? '矮人在丘陵中' : '侏儒相助';
  if ((sp.kind === 'woods' || sp.kind === 'forest') && isChar(p, 'sprite')) return '小仙子在林中';
  return null;
}

/** 是否可以不掷骰（峭壁 / 深渊 / 森林） */
export function mayNotRoll(p: Player, kind: string): boolean {
  if (kind === 'crags') return isChar(p, 'dwarf') || isChar(p, 'troll') || isChar(p, 'highlander') || isChar(p, 'scout') || hasFol(p, 'gnome') || hasFol(p, 'guide') || hasFol(p, 'wayfarer');
  if (kind === 'chasm') return isChar(p, 'dwarf') || isChar(p, 'highlander') || isChar(p, 'scout') || hasFol(p, 'guide');
  if (kind === 'forest') return isChar(p, 'elf') || isChar(p, 'scout') || isChar(p, 'leprechaun') || hasFol(p, 'guide') || hasFol(p, 'pixie');
  return false;
}

/** 把牌收入囊中的说法：物品“拿走”，随从“带走” */
export const takeWord = (id: string) => (CARD[id]?.type === 'follower' ? '带走' : '拿走');
