// 引擎核心：对局状态机。整局是一个生成器，每次需要玩家选择就 yield 一组 Decision；
// 对局可以由 setup + 选择历史完整重建（回放、断线恢复、存档都靠这一点）。
import { CARD, CARDS, CATACLYSM_FROM_BASE, CATACLYSM_SPACES, CHARACTER, CHARACTERS, SPACE, SPACES } from '../data';
import { nextRandom, randInt, shuffle } from './rng';
import {
  alive, bound, canOwn, capacity, charDef, darkFate, fateBlocked, lightFate, spendLight, spendDark, destiniesOf, objectLoad, protectedObj, craft, fateValue, hasAmulet, hasFol, isChar, isCursed, isTalismanId, kindOf, lifeValue, magicUsable, noArmourChar, spaceAt, spellLimit, strength,
} from './stats';
import type { CardInst, Choice, Decision, DecisionTag, GameSetup, GameState, LogEntry, Option, Player, RespondIn } from './types';
import { ALIGN_ZH, DEFAULT_OPTIONS, type Alignment } from './types';
import { turn } from './turn';
import { rerollDie } from './combat';
import { returnQuest } from './encounter';
import { REG, type LoseOpts } from './registry';
import { anyTimeWindow } from './anytime';
import { noteAdd, noteDeath, noteGold, noteRegion, noteStats, tallyOf } from './tally';
import './packs';

export type Gen<T = void> = Generator<Decision[], T, Choice[]>;

/** ask / yesNo 的附加字段；resp 标出响应类询问（yesNo 的默认项缺省为 'no'） */
export type AskExtra = Partial<Omit<Decision, 'resp'>> & { resp?: RespondIn };

/** 防止失去生命类响应的关键程度：要失去的是最后的生命时为 'high'（任何设置都问），否则 'key'（“有意义时询问”档必问） */
export const lifeStakes = (p: Player, loss = 1): 'high' | 'key' => (p.lives <= loss ? 'high' : 'key');

/**
 * 战斗中花命运重掷攻击骰的关键程度：mine / theirs 是当前攻击点数，base 是不含骰子的部分。
 * 重掷怎么都追不上（打平都不可能）时为 'none'；落败要掉最后一条命时 'high'；其余落败 / 平手为 'key'。
 * 骰子最大按 8 算（弯刀掷出 6 再 +2 之类），宁可多问，不错判成“没用”
 */
export function rerollStakes(p: Player, mine: number, theirs: number, base: number): 'none' | 'key' | 'high' {
  const top = base + 8;
  if (mine < theirs ? top < theirs : top <= theirs) return 'none';
  return mine < theirs && p.lives <= 1 ? 'high' : 'key';
}

/**
 * 引擎版本，写进存档 / 房间的 setup.v，回放时原样传回。
 * 1：开局没洗冒险 / 地下城 / 法术牌堆；2 起开局洗牌（main 里按 v >= 2 区分，1 的旧存档仍能回放）。
 * 3：林地、先驱者 + 龙、血月、圣池 + 高地、冥界 / 深渊国度 / 促销 + 大灾变 + 城市、火焰之地补完机制，新增了大量询问决策。
 *    这些新机制没有按版本号分支，v < 3 的存档回放到新决策处会错位（Game.replay 抛“回放失败”）。
 * 5：逐张核对基础版、收割者、地下城、冰霜之地、城市，新增询问（德鲁伊遭遇前改阵营、守护术 / 复原保随从、命运宝珠是否使用、
 *    武僧 / 牧师祈祷 5→6、冰霜之地黑冰时机等），同样没有按版本号分支，旧存档回放到这些位置会错位。
 * 6：rulings 里的简化全部改回原文。新增“随时”类的打断窗口（anytime.ts：别人回合开始、战斗前、即将失去最后 1 条生命、
 *    牌要被焚毁 / 要被火伤到、自己回合结束时询问；回合开始 / 移动后 / 战斗前菜单多出这些选项），牌上的法术（法术石、远古之名）
 *    按各法术的时机进各个施法窗口，以及恐翼掷几颗骰、高地人 / 克拉文多抽、魔导师派哪些随从、宝箱 + 藏宝图加几点、
 *    大灾变哨兵选战斗方式、虚空恶魔拿标记还是留战利品、治疗药水保随从、烈焰王冠路过时交出、吉普赛人 / 星盘避开别人抽到的事件、
 *    私人请柬换居民、拾荒选牌堆、星界幽魂 / 裂隙从任意弃牌堆挑牌等询问；回合菜单里收割者药剂、毁灭之杖、圣约瑟芬、
 *    德鲁伊法杖、占星师、寒冬之油的选项值也改了（any: 开头）。同样没有按版本号分支，旧存档回放到这些位置会错位。
 * 7：生魂替身（W22）全部接入：被要求失去命运 / 力量 / 智力、弃掉（含被杀死、焚毁）物品 / 随从 / 法术时，持有替身的角色多一次
 *    “弃掉替身免掉这次”的询问；失去生命时弃替身改为免掉这次还没抵掉的全部生命（原来只免 1 条）。只有持有生魂替身的对局受影响：
 *    没有替身时不多出任何决策、不多动随机数，v6 存档照常回放；持有替身的 v6 存档回放到这些位置会错位。
 * 8：69 名角色逐条核对能力（test/char-abilities-*.test.ts）后的修正，只影响用到这些角色的对局：
 *    食尸鬼 / 食人魔酋长杀死“自己结算击杀”的扩展敌人后也问复活 / 收服（多一次询问）；飞贼在基础版商店（铁匠、集市、集市日、货郎……）
 *    多出“行窃”选项；酒馆女侍掷骰移动可以停在途中有角色的格子、2 人以上时问先给谁倒酒；古橡的林中恢复从回合开始挪到回合结束；
 *    斥候只能标记刚抽到的牌、标记的牌离开那一格后标记收回；蛛后可以自愿停在蛛网上，有人停下就翻成爬蛛（不等回合结束）；
 *    图腾战士 +1 从战斗前的准备挪到掷攻击骰之后；盗墓贼在墓地弃掉的 7 张放到弃牌堆底（冒险弃牌堆顺序变了）；
 *    武僧 / 牛头人 / 古橡不再掷信仰之盾、护法头盔、镜盾、全身板甲（少掷骰）；工匠的自动随从盔甲照常掷骰（多掷骰）；
 *    拾荒者回合结束藏物品时列出全部物品（之前只列比藏着的更值钱的）。
 *    同样没有按版本号分支：没有这些角色的 v7 存档照常回放，有的回放到这些位置会错位。
 */
export const ENGINE_VERSION = 8;

/** 结束当前角色的回合 */
export class EndTurn {
  constructor(public why = '') {}
}
/** 角色被移动到别的格子；encounter = 是否在新格继续遭遇 */
export class Moved {
  constructor(public encounter: boolean) {}
}
/** 对局结束。winners：共享胜利时的全部胜者（含 winner，按座位顺序）；只有一名胜者时不传 */
export class GameOver {
  constructor(public winner: number | null, public reason: string, public winners?: number[]) {}
}

export interface HistoryEntry {
  seat: number;
  v: Choice;
}

export const cardName = (id: string) => CARD[id]?.name ?? id;
/** 城市牌堆和商店牌堆（state.decks 里的） */
export const SHOP_DECKS: string[] = ['city', 'armoury', 'pet', 'emporium', 'potion', 'stables', 'wanted'];
export type AdvDeck = 'adventure' | 'dungeon' | 'city' | 'highland' | 'woodland' | 'harbinger' | 'varthrax' | 'cadorus' | 'grilipus' | 'nether' | 'bridge' | 'tunnel' | 'denizen'
  // 私人牌摞（斯库尔德）：`own:<state.decks 的键>:<抽完后改抽的牌堆>`
  | `own:${string}`;
/** 扩展的冒险类牌堆（存在 state.decks，弃牌在 `<牌堆>_discard`）；圣物弃置时移出游戏 */
const EXP_DECKS = ['highland', 'relic', 'woodland', 'path', 'destiny', 'terrain', 'reward', 'harbinger', 'varthrax', 'cadorus', 'grilipus', 'nether', 'bridge', 'tunnel', 'remnant', 'denizen'];
/** 弃牌放在 `<牌堆>_discard`、用完洗回的牌堆 */
const PILE_DECKS: Record<string, string> = { highland: '高地', woodland: '林地', harbinger: '先驱者', varthrax: '瓦斯拉克斯', cadorus: '卡多鲁斯', grilipus: '格里利普斯', nether: '冥界', bridge: '桥', tunnel: '隧道', denizen: '居民' };
/** 大灾变版图的格子名（开局时按选项设置；每个进程同时只跑一局时有效，日志用） */
let boardNames: Record<string, string> | null = null;
export const spaceName = (id: string) => boardNames?.[id] ?? SPACE[id]?.name ?? id;

function initialState(setup: GameSetup): GameState {
  // 旧存档可能缺少新加的选项
  setup.options = { ...DEFAULT_OPTIONS, ...setup.options };
  const spaces: GameState['spaces'] = {};
  // 只建立基础版图和已启用扩展的格子（未启用的角落版图不会被“任意一格”类效果选中）
  for (const sp of SPACES) if (sp.pack === 'base' || setup.options.packs.includes(sp.pack)) spaces[sp.id] = { cards: [], gold: 0 };
  const purchase: Record<string, number> = {};
  const adventure: string[] = [];
  const dungeonDeck: string[] = [];
  const treasures: string[] = [];
  const spellDeck: string[] = [];
  const decks: Record<string, string[]> = {};
  let talismans = 0;
  for (const c of CARDS) {
    if (!setup.options.packs.includes(c.pack)) continue;
    if (c.deck === 'adventure') {
      if (c.needsBoard && !setup.options.packs.includes(c.needsBoard)) continue;
      for (let i = 0; i < c.copies; i++) adventure.push(c.id);
    } else if (c.deck === 'dungeon') for (let i = 0; i < c.copies; i++) dungeonDeck.push(c.id);
    else if (c.deck === 'treasure') treasures.push(c.id);
    else if (c.deck === 'spell') for (let i = 0; i < c.copies; i++) spellDeck.push(c.id);
    else if (c.deck === 'purchase') purchase[c.id] = c.copies;
    else if (c.deck === 'talisman') talismans += c.copies;
    else if (SHOP_DECKS.includes(c.deck) || EXP_DECKS.includes(c.deck)) for (let i = 0; i < c.copies; i++) (decks[c.deck] ??= []).push(c.id);
  }
  return {
    options: setup.options,
    rng: setup.seed | 0,
    rngCount: 0,
    phase: 'setup',
    turn: 0,
    round: 1,
    active: 0,
    players: setup.seats.map((st, seat) => ({
      seat, name: st.name, ai: !!st.ai, char: null, out: false, space: 'o0', str: 0, craft: 0, lives: 0, fate: 0, gold: 0,
      objects: [], followers: [], spells: [], trophies: [], align: 'neutral' as Alignment, alignTurn: -1, toad: 0, tStr: 0, tCraft: 0,
      miss: 0, quest: null, next: null, enslaved: false, inner: null, back: false, potion: 0, mercTurn: -1, cast: 0, castMax: 0,
      ditched: [], used: [],
    })),
    spaces,
    adventure,
    advDiscard: [],
    dungeonDeck,
    dungeonDiscard: [],
    treasures,
    decks,
    cityDiscard: [],
    spellDeck,
    spellDiscard: [],
    purchase,
    talismans,
    uid: 1,
    crownReached: false,
    quests: CARDS.filter((c) => c.deck === 'quest' && setup.options.packs.includes(c.pack)).map((c) => c.id),
    reaper: setup.options.packs.includes('reaper') && setup.options.variants.includes('reaper') ? 'm0' : null,
    ext: {},
    ending: 'command',
    endingRevealed: true,
    blizzard: null,
    destroyMagic: null,
    extraTurns: 0,
    log: [],
  };
}

/** 生魂替身：AI 弃替身的门槛（损失估值） */
const FETCH_WORTH = 2;
/** 巴不得甩掉的随从（诅咒类）：失去它们不算损失，不值得弃替身 */
const UNWANTED = ['fetch', 'cursed_by_a_hag', 'poltergeist', 'black_cat', 'deathstalker', 'false_prophet', 'gremlin', 'old_man_of_the_sea', 'haunt'];
/** 生魂替身：失去这张牌的估值（物品 / 随从 2，法术 1；替身自己、诅咒类随从、受诅咒的物品 0） */
export function cardWorth(c: CardInst): number {
  if (UNWANTED.includes(c.id) || isCursed(c.id)) return 0;
  return CARD[c.id]?.type === 'spell' ? 1 : 2;
}
/** 一组牌全部失去的估值 */
export const lossWorth = (cs: CardInst[]) => cs.reduce((a, c) => a + cardWorth(c), 0);
/** 从一组牌里自己挑 n 张失去的估值（挑最不值钱的） */
export const pickWorth = (cs: CardInst[], n = 1) => cs.map(cardWorth).sort((a, b) => a - b).slice(0, n).reduce((a, b) => a + b, 0);
/** 失去 n 点力量实际会少几点（努阿达的项环挡住时为 0） */
export function strLoss(g: Game, p: Player, n = 1): number {
  if (p.objects.some((o) => o.id === 'nuadus_torc') && magicUsable(g.s, {}, p)) return 0;
  return Math.min(n, p.toad > 0 ? p.tStr : p.str);
}
/** 失去 n 点智力实际会少几点 */
export function craftLoss(p: Player, n = 1): number {
  return Math.min(n, p.toad > 0 ? p.tCraft : p.craft);
}

export class Game {
  s: GameState;
  history: HistoryEntry[] = [];
  waiting: Decision[] = [];
  answers: (Choice | undefined)[] = [];
  /** 上一次 roll 的第一颗骰被厄运术定死（调用方据此不再提供重掷） */
  lastRollForced = false;
  private gen: Gen;

  constructor(public setup: GameSetup) {
    this.s = initialState(setup);
    boardNames = this.s.options.packs.includes('cataclysm') ? Object.fromEntries(CATACLYSM_SPACES.map((x) => [x.id, x.name])) : null;
    this.gen = this.main();
    this.resume(undefined);
  }

  static replay(setup: GameSetup, history: HistoryEntry[]): Game {
    const g = new Game(setup);
    for (const h of history) {
      const err = g.submit(h.seat, h.v);
      if (err) throw new Error(`回放失败（第 ${g.history.length} 步）：${err}`);
    }
    return g;
  }

  /** 尽量回放：遇到对不上的一步（旧版本引擎录下的存档）就停在那里，返回已回放的步数 */
  static replayPartial(setup: GameSetup, history: HistoryEntry[]): { game: Game; applied: number } {
    const g = new Game(setup);
    for (const h of history) if (g.submit(h.seat, h.v)) break;
    return { game: g, applied: g.history.length };
  }

  get over() {
    return this.s.phase === 'over';
  }

  pendingFor(seat: number): Decision | undefined {
    return this.waiting.find((d, i) => d.seat === seat && this.answers[i] === undefined);
  }

  submit(seat: number, v: Choice): string | null {
    if (this.over) return '对局已结束';
    const i = this.waiting.findIndex((d, j) => d.seat === seat && this.answers[j] === undefined);
    if (i < 0) return '现在还没轮到你选';
    if (!this.waiting[i].options.some((o) => o.v === v)) return '这个选项不能选';
    this.answers[i] = v;
    this.history.push({ seat, v });
    if (this.answers.every((a) => a !== undefined)) this.resume(this.answers as Choice[]);
    return null;
  }

  private resume(input: Choice[] | undefined) {
    try {
      const r = this.gen.next(input as Choice[]);
      if (r.done) this.waiting = [];
      else {
        this.waiting = r.value;
        this.answers = new Array(r.value.length).fill(undefined);
      }
    } catch (e) {
      if (!(e instanceof GameOver)) throw e;
      this.finish(e);
    }
  }

  private finish(e: GameOver) {
    this.waiting = [];
    this.s.phase = 'over';
    this.s.winner = e.winner;
    this.s.winReason = e.reason;
    this.s.focus = undefined;
    // 共享胜利（屠龙者并列最多、审判日同阵营、持光者……）：记下全部胜者
    const co = [...new Set([...(e.winner === null ? [] : [e.winner]), ...(e.winners ?? [])])].sort((a, b) => a - b);
    if (co.length > 1) this.s.winners = co;
    const w = e.winner === null ? null : this.s.players[e.winner];
    if (co.length > 1) this.log(`${co.map((i) => `${this.s.players[i].name}（${charName(this.s.players[i])}）`).join('、')} 共同获胜：${e.reason}`, { kind: 'end' });
    else this.log(w ? `${w.name}（${charName(w)}）获胜：${e.reason}` : `对局结束：${e.reason}`, { kind: 'end' });
  }

  // =====================================================================
  // 基础工具
  // =====================================================================

  log(t: string, extra: Partial<LogEntry> = {}) {
    const e: LogEntry = { t, ...extra };
    // 获得 / 失去类条目：正在结算某张牌、且文字里没提到它时，记下来源（界面显示“← 某牌”，可悬停看卡）
    const f = this.s.focus;
    if ((e.kind === 'gain' || e.kind === 'loss') && f && !e.card && !e.src && e.seat === this.s.active && CARD[f] && !t.includes(CARD[f].name)) e.src = f;
    this.s.log.push(e);
  }

  p(seat: number) {
    return this.s.players[seat];
  }

  get cur() {
    return this.s.players[this.s.active];
  }

  rand(n: number) {
    return randInt(this.s, n);
  }

  random() {
    return nextRandom(this.s);
  }

  d6() {
    // 教学剧本：先按预设点数出，用完再照常随机（不带剧本时不经过这里的分支，随机数消耗不变）
    const sd = this.setup.script?.dice;
    if (sd) {
      const i = this.s.scriptDie ?? 0;
      if (i < sd.length) {
        this.s.scriptDie = i + 1;
        return sd[i];
      }
    }
    return this.rand(6) + 1;
  }

  /** AI 的随机性：不能动对局随机数（回放只重放选择，不重跑 AI） */
  aiRandom() {
    return Math.random();
  }

  /**
   * 向一名玩家提问。extra.resp 标出“可选的响应类询问”（见 Respond）：只是给界面 / 在线房间看的标记，
   * 不影响决策序列；默认项不在选项里时（标错了）丢掉标记，测试里 strictResp 打开时直接报错
   */
  *ask(seat: number, tag: DecisionTag, prompt: string, options: Option[], extra: AskExtra = {}): Gen<Choice> {
    if (options.length === 0) throw new Error(`没有选项：${prompt}`);
    const { resp, ...rest } = extra;
    // -0 的估值经 JSON 往返会变成 0（存档 / 联机同步后决策对不上），统一成 0
    for (const o of options) if (Object.is(o.rate, -0)) o.rate = 0;
    const d: Decision = { seat, tag, prompt, options, ...rest };
    // 正在和格子上的人物打交道（见 meet）：这名玩家的询问都带上人物形象，托盘上画出这个人
    if (this.npc && this.npc.seat === seat && d.npc === undefined) d.npc = this.npc.id;
    if (resp) {
      const def = resp.def ?? (tag === 'yesno' ? 'no' : undefined);
      if (def !== undefined && options.some((o) => o.v === def)) d.resp = { ...resp, def };
      else if (Game.strictResp) throw new Error(`响应标记的默认项不在选项里：${prompt}`);
    }
    const [v] = yield [d];
    return v;
  }

  /** 当前在和哪个格子人物打交道（只给界面看，不进存档；重放时随生成器重新设置） */
  npc: { id: string; seat: number } | null = null;

  /** 和格子上的人物（神秘人、铁匠、商人……）打交道：期间问这名玩家的话都带上这个人物的形象 */
  *meet<T>(p: Player, id: string, body: Gen<T>): Gen<T> {
    const prev = this.npc;
    this.npc = { id, seat: p.seat };
    try {
      return yield* body;
    } finally {
      this.npc = prev;
    }
  }

  /** 测试用：响应标记的默认项对不上时报错（正式运行时只丢掉标记） */
  static strictResp = false;

  /** 是 / 否。响应类询问在 extra.resp 里标出来源，默认项缺省为“否” */
  *yesNo(seat: number, prompt: string, yes = '是', no = '否', rate?: [number, number], extra: AskExtra = {}): Gen<boolean> {
    const v = yield* this.ask(seat, 'yesno', prompt, [
      { v: 'yes', label: yes, rate: rate?.[0] },
      { v: 'no', label: no, rate: rate?.[1] },
    ], extra);
    return v === 'yes';
  }

  /** 同时询问多名玩家 */
  *askAll(decs: Decision[]): Gen<Choice[]> {
    if (!decs.length) return [];
    return yield decs;
  }

  /**
   * 角色掷骰（可花命运重掷其中一颗）。rate 估计结果好坏，供 AI 判断是否重掷。
   * fate=false 用于不允许重掷的掷骰（如替别人掷）。
   */
  *roll(p: Player, n: number, why: string, opts: { rate?: (dice: number[]) => number; fate?: boolean } = {}): Gen<number[]> {
    // 林地：泥沼、愚行之途每颗骰 -1（最低 1）
    const minus = spaceAt(this.s, p.space).kind === 'bog' || p.path === 'path_of_folly' ? 1 : 0;
    // 厄运术：第一颗骰直接取指定点数，且不能重掷
    let forced: number | undefined;
    for (const h of REG.hooks) if (forced === undefined && h.beforeRoll) {
      const r = yield* h.beforeRoll(this, p, n, why, opts.rate);
      if (r !== undefined) forced = r;
    }
    const dice = Array.from({ length: n }, (_, i) => (i === 0 && forced !== undefined ? forced : Math.max(1, this.d6() - minus)));
    this.lastRollForced = forced !== undefined;
    this.log(`${p.name} 掷骰（${why}）：${dice.join('、')}`, { kind: 'roll', seat: p.seat, dice: [...dice] });
    // 结果已经是最好的就不问了
    const best = opts.rate && dice.every((_, i) => (i === 0 && forced !== undefined) || [1, 2, 3, 4, 5, 6].every((f) => opts.rate!(dice.map((x, j) => (j === i ? f : x))) <= opts.rate!(dice)));
    if (opts.fate !== false && this.fateToSpend(p) > 0 && alive(p) && !best && !(n === 1 && forced !== undefined)) {
      const rate = opts.rate;
      const cur = rate ? rate(dice) : 0;
      const options: Option[] = [{ v: 'keep', label: '接受结果', rate: cur }];
      const seen = new Set<number>();
      dice.forEach((d, i) => {
        if (seen.has(d) || (i === 0 && forced !== undefined)) return;
        seen.add(d);
        let avg = 0;
        if (rate) for (let f = 1; f <= 6; f++) avg += rate(dice.map((x, j) => (j === i ? f : x))) / 6;
        options.push({ v: String(i), label: n > 1 ? `花 1 点命运重掷 ${d}` : '花 1 点命运重掷', rate: rate ? avg - 0.15 : -1 });
      });
      const v = yield* this.ask(p.seat, 'reroll', `${why}：掷出 ${dice.join('、')}`, options, { resp: { def: 'keep', src: 'rule:fate', name: '命运重掷', stakes: rate ? undefined : 'blind' } });
      if (v !== 'keep') {
        const i = Number(v);
        this.payFate(p);
        if (!(yield* fateRerollGate(this, p, 'light', p))) {
          dice[i] = yield* rerollDie(this, p, dice[i]);
          dice[i] = yield* afterFateReroll(this, p, 'light', p, dice[i], rate && ((d) => rate(dice.map((x, j) => (j === i ? d : x)))));
          this.log(`${p.name} 花 1 点命运重掷：${dice.join('、')}`, { kind: 'roll', seat: p.seat, dice: [...dice] });
        }
      }
    }
    // 扩展：掷骰后改点数（蛛后的爬蛛、神灯）
    for (const h of REG.hooks) if (h.adjustRoll && alive(p)) yield* h.adjustRoll(this, p, dice, why, opts.rate);
    // 月之咒、荒野之赐：掷完之后改点数
    if (alive(p)) for (const h of REG.hooks) if (h.rolled) yield* h.rolled(this, p, dice, why, opts.rate);
    return dice;
  }

  /**
   * 此刻能施放的法术：手里的法术（唤法者给的、本轮拿到的不算），加上牌上载着的法术（法术石、远古之名，视为由他施放）。
   * 各施法时机都从这里找法术，所以牌上的法术和手里的一样，按各法术自己的时机施放
   */
  castables(p: Player): CardInst[] {
    const hand = p.spells.filter((c) => c.noCast !== this.s.round);
    return [...hand, ...REG.hooks.flatMap((h) => h.heldSpells?.(this, p) ?? [])];
  }

  /** 按 id 找一个此刻能施放的法术 */
  castable(p: Player, id: string): CardInst | undefined {
    return this.castables(p).find((c) => c.id === id);
  }

  /** 法术离手（施放时）：手里的直接拿掉；牌上载着的从牌上拿掉（法术石碎裂、远古之名弃掉由扩展处理） */
  spendSpell(p: Player, c: CardInst) {
    if (p.spells.includes(c)) {
      p.spells = p.spells.filter((x) => x !== c);
      return;
    }
    for (const h of REG.hooks) if (h.useHeldSpell?.(this, p, c)) return;
  }

  /** 此刻能花来重掷的命运点数（含亡者之运、幸运石等牌上的命运） */
  fateToSpend(p: Player): number {
    if (fateBlocked(p)) return 0;
    return spendLight(p) + REG.hooks.reduce((a, h) => a + (h.spareFate?.(this, p) ?? 0), 0);
  }

  /** 支付 1 点命运：先用牌上的命运（亡者之运、幸运石），没有再用自己的 */
  payFate(p: Player) {
    tallyOf(this.s, p.seat).fateSpent++;
    for (const h of REG.hooks) if (h.paySpareFate?.(this, p)) return;
    p.fate--;
  }

  /** 随从被杀死：扩展可以阻止（牧师）或让它复活（女武神）。返回 true 表示随从留了下来 */
  *killFollower(p: Player, f: CardInst, why = ''): Gen<boolean> {
    return yield* this.loseFollower(p, f, why, true);
  }

  /**
   * 随从离开角色、回到弃牌堆：被杀死（kill）或被弃掉（失去、献祭、用完离去、甩掉……）。
   * 被杀死时牧师、女武神可以阻止；被弃掉时高贵者可以拿走。返回 true 表示随从留在了 p 身上。
   * 抛弃（留在格上）走 ditch，被别人拿走走 takeFrom，都不经过这里。
   */
  *loseFollower(p: Player, f: CardInst, why: string, kill = false): Gen<boolean> {
    if (kill) for (const h of REG.hooks) if (h.followerKilled && (yield* h.followerKilled(this, p, f))) return true;
    // 守护术：也能防止随从被杀死（持有者自己施放）
    if (kill && p.followers.includes(f) && !f.raised && !f.charmed && f.id !== 'cursed_by_a_hag' && f.id !== 'poltergeist') {
      const sp = this.castable(p, 'preservation');
      const worth = ['maiden', 'unicorn', 'prince', 'princess', 'mule', 'gnome', 'guide'].includes(kindOf(f.id)) || !!CARD[f.id]?.mods;
      if (sp && canCastNow(this, p) && (yield* this.yesNo(p.seat, `${cardName(f.id)}就要被杀死了（${why}），要不要施放【守护术】保住它？`, '施放', '不施放', [worth ? 0.4 : -0.2, 0], { resp: { src: 'preservation' } }))
        && (yield* castSpell(this, p, sp))) {
        this.log(`【守护术】保住了${cardName(f.id)}`, { seat: p.seat });
        return true;
      }
    }
    p.followers = p.followers.filter((x) => x !== f);
    if (!kill) for (const h of REG.hooks) if (h.followerDiscarded && (yield* h.followerDiscarded(this, p, f, why))) return false;
    this.discard(f, p);
    return false;
  }

  /** 角色弃掉自己的一张牌（物品 / 随从 / 法术，回到牌堆）：随从走 loseFollower（高贵者可以拿走） */
  *discardOwn(p: Player, c: CardInst, why: string): Gen {
    if (p.followers.includes(c)) {
      yield* this.loseFollower(p, c, why);
      return;
    }
    if (c.id === 'concealed_pouch') for (const o of p.objects) o.pouched = false;
    p.objects = p.objects.filter((x) => x !== c);
    p.spells = p.spells.filter((x) => x !== c);
    this.discard(c, p);
  }

  /**
   * taker 要从 victim 那里拿走 c：被拿的一方能否抵消（守财奴之握、背囊）。返回 true 表示没拿成。
   * 拿走后另有去处的（军阀征召）先问这里，再自己移走；一般用 takeFrom
   */
  *takeBlocked(taker: Player, victim: Player, c: CardInst): Gen<boolean> {
    for (const h of REG.hooks) if (h.beforeTake && (yield* h.beforeTake(this, taker, victim, c))) return true;
    return !victim.objects.includes(c) && !victim.followers.includes(c);
  }

  /**
   * 从 victim 那里拿走一件物品或随从（战胜奖励、偷窃、蛊惑、夺走随从、夺取术、催眠术……）。
   * 先让被拿的一方抵消（守财奴之握、背囊）；没被抵消就从他身上移走，交给 taker（拿不了的留在 taker 所在格）。
   * 返回 true 表示拿走了。how 是日志里的说法（拿走 / 偷走 / 带走……），null 表示调用方自己写日志
   */
  *takeFrom(taker: Player, victim: Player, c: CardInst, how: string | null = '拿走'): Gen<boolean> {
    if (yield* this.takeBlocked(taker, victim, c)) return false;
    victim.objects = victim.objects.filter((x) => x !== c);
    victim.followers = victim.followers.filter((x) => x !== c);
    if (c.id === 'concealed_pouch') for (const o of victim.objects) o.pouched = false;
    if (how) this.log(`${taker.name} 从 ${victim.name} 那里${how}【${cardName(c.id)}】`, { seat: taker.seat, card: c.id });
    yield* this.give(taker, c);
    yield* this.fixObjects(victim);
    yield* this.fixSpells(victim);
    return true;
  }

  // ---------- 卡牌 ----------

  inst(id: string): CardInst {
    return { uid: this.s.uid++, id };
  }

  /** 抽冒险牌；deck='dungeon' 抽地下城牌，'city' 抽城市牌 */
  drawAdventure(deck: AdvDeck = 'adventure'): CardInst | null {
    const s = this.s;
    // 私人牌摞：抽完了就照常从原牌堆抽
    if (deck.startsWith('own:')) {
      const [, key, from] = deck.split(':');
      const d = s.decks[key];
      if (d?.length) {
        const id = d.pop()!;
        if (!d.length) delete s.decks[key];
        return this.inst(id);
      }
      return this.drawAdventure(from as AdvDeck);
    }
    if (deck === 'city') {
      const d = (s.decks.city ??= []);
      if (!d.length) {
        if (!s.cityDiscard.length) return null;
        s.decks.city = shuffle(s, s.cityDiscard);
        s.cityDiscard = [];
        this.log('城市牌堆抽完了，把弃牌堆洗成新牌堆');
      }
      return this.inst(s.decks.city.pop()!);
    }
    if (PILE_DECKS[deck]) {
      const d = (s.decks[deck] ??= []);
      if (!d.length) {
        const dis = s.decks[`${deck}_discard`] ?? [];
        if (!dis.length) return null;
        s.decks[deck] = shuffle(s, dis);
        s.decks[`${deck}_discard`] = [];
        this.log(`${PILE_DECKS[deck]}牌堆抽完了，把弃牌堆洗成新牌堆`);
      }
      return this.inst(s.decks[deck].pop()!);
    }
    if (deck === 'dungeon') {
      if (!s.dungeonDeck.length) {
        if (!s.dungeonDiscard.length) return null;
        s.dungeonDeck = shuffle(s, s.dungeonDiscard);
        s.dungeonDiscard = [];
        this.log('地下城牌堆抽完了，把弃牌堆洗成新牌堆');
      }
      return this.inst(s.dungeonDeck.pop()!);
    }
    if (!s.adventure.length) {
      if (!s.advDiscard.length) return null;
      s.adventure = shuffle(s, s.advDiscard);
      s.advDiscard = [];
      this.log('冒险牌堆抽完了，把弃牌堆洗成新牌堆');
    }
    return this.inst(s.adventure.pop()!);
  }

  /** 这名角色此刻抽“冒险牌”时实际用哪个牌堆（在地下城里、黑暗住民期间抽地下城牌） */
  deckFor(p: Player): AdvDeck {
    for (const h of REG.hooks) {
      const d = h.drawDeck?.(this, p);
      if (d) return d;
    }
    if (SPACE[p.space]?.region === 'city') return 'city';
    if (SPACE[p.space]?.region === 'highland') return 'highland';
    if (SPACE[p.space]?.region === 'woodland') return 'woodland';
    if (!this.s.options.packs.includes('dungeon')) return 'adventure';
    return SPACE[p.space]?.region === 'dungeon' || this.s.ext.denizens ? 'dungeon' : 'adventure';
  }

  drawSpellCard(): CardInst | null {
    const s = this.s;
    if (!s.spellDeck.length) {
      if (!s.spellDiscard.length) return null;
      s.spellDeck = shuffle(s, s.spellDiscard);
      s.spellDiscard = [];
    }
    return this.inst(s.spellDeck.pop()!);
  }

  /** 卡牌离开角色或格子：回到各自的牌堆。by：弃牌的角色（盗墓贼弃掉的冒险牌放到弃牌堆底） */
  discard(c: CardInst, by?: Player) {
    const d = CARD[c.id];
    if (!d) return;
    if (REG.hooks.some((h) => h.redirectDiscard?.(this, c))) return;
    for (const h of REG.hooks) h.onDiscard?.(this, c);
    // 牌上放着的东西（当铺、骗子的物品，通缉名单上的通缉令）一并归还
    for (const o of c.on ?? []) this.discard(o, by);
    c.on = undefined;
    if (c.id === 'wanted_list' && c.held) for (const id of c.held) (this.s.decks.wanted ??= []).unshift(id);
    if (c.id === 'wanted_list' || c.id === 'pantheon') c.held = undefined;
    if (d.deck === 'purchase') this.s.purchase[c.id] = (this.s.purchase[c.id] ?? 0) + 1;
    else if (d.deck === 'talisman' && c.id !== 'talisman_card' && this.s.decks.ctalisman) this.s.decks.ctalisman.push(c.id);
    else if (d.deck === 'talisman') this.s.talismans++;
    else if (d.deck === 'spell') this.s.spellDiscard.push(c.id);
    else if (d.deck === 'dungeon') this.s.dungeonDiscard.push(c.id);
    else if (d.deck === 'treasure') this.log(`宝藏【${d.name}】被移出游戏`);
    else if (d.deck === 'city') this.s.cityDiscard.push(c.id);
    else if (PILE_DECKS[d.deck]) (this.s.decks[`${d.deck}_discard`] ??= []).push(c.id);
    // 路途 / 天命回到牌堆底
    else if (d.deck === 'path' || d.deck === 'destiny' || d.deck === 'terrain') (this.s.decks[d.deck] ??= []).unshift(c.id);
    else if (d.deck === 'relic') this.log(`圣物【${d.name}】被移出游戏`);
    // 商店牌放回对应牌堆底部，可以再次买到
    else if (SHOP_DECKS.includes(d.deck)) (this.s.decks[d.deck] ??= []).unshift(c.id);
    else if (d.deck === 'alignment' || d.deck === 'ending') return;
    else if (by && REG.hooks.some((h) => h.discardBottom?.(this, c, by))) this.s.advDiscard.unshift(c.id);
    else this.s.advDiscard.push(c.id);
  }

  /** 牌被弃掉后进哪个弃牌堆（与 discard 的去向一致；不进弃牌堆的牌返回 null） */
  discardPile(id: string): string[] | null {
    const d = CARD[id];
    if (!d) return null;
    if (d.deck === 'spell') return this.s.spellDiscard;
    if (d.deck === 'dungeon') return this.s.dungeonDiscard;
    if (d.deck === 'city') return this.s.cityDiscard;
    if (PILE_DECKS[d.deck]) return (this.s.decks[`${d.deck}_discard`] ??= []);
    if (['purchase', 'talisman', 'treasure', 'path', 'destiny', 'terrain', 'relic', 'alignment', 'ending'].includes(d.deck) || SHOP_DECKS.includes(d.deck)) return null;
    return this.s.advDiscard;
  }

  /**
   * 角色因卡牌效果抽 1 张冒险类牌（不经过抽牌格）。先给回收等“即将抽牌”的效果一个机会。
   * deck 缺省按他此刻的位置决定（地下城牌、城市牌……）；连抽几张时只在第一张前询问（ask=false 不再问）
   */
  *drawCard(p: Player, deck: AdvDeck = this.deckFor(p), ask = true): Gen<CardInst | null> {
    if (ask) for (const h of REG.hooks) if (h.preDraw) yield* h.preDraw(this, p, deck);
    const c = this.drawAdventure(deck);
    // 扩展：抽到就没了（烈焰诅咒焚毁）——当作没抽到
    if (c && REG.hooks.some((h) => h.drewCard?.(this, p, c))) return null;
    return c;
  }

  /** 冒险类牌堆的抽牌堆和弃牌堆（数组末尾是顶）；私人牌摞按它抽完后改抽的牌堆算 */
  piles(deck: AdvDeck): { draw: string[]; discard: string[] } {
    const s = this.s;
    if (deck.startsWith('own:')) return this.piles(deck.split(':')[2] as AdvDeck);
    if (deck === 'city') return { draw: (s.decks.city ??= []), discard: s.cityDiscard };
    if (deck === 'dungeon') return { draw: s.dungeonDeck, discard: s.dungeonDiscard };
    if (PILE_DECKS[deck]) return { draw: (s.decks[deck] ??= []), discard: (s.decks[`${deck}_discard`] ??= []) };
    return { draw: s.adventure, discard: s.advDiscard };
  }

  /** 从商店牌堆拿牌：id 指定任选，不指定拿牌堆顶 */
  takeShop(deck: string, id?: string): CardInst | null {
    const d = this.s.decks[deck];
    if (!d?.length) return null;
    const i = id ? d.lastIndexOf(id) : d.length - 1;
    if (i < 0) return null;
    return this.inst(d.splice(i, 1)[0]);
  }

  /** 现在还能不能拿到护符（护符牌堆、基础护符，或唯一护符在别人手里 / 格子上） */
  talismanLeft(taker: Player = this.cur): boolean {
    const deck = this.s.decks.ctalisman;
    if (!deck) return this.s.talismans > 0;
    return deck.length > 0 || REG.hooks.some((h) => h.talismanReachable?.(this, taker));
  }

  takePurchase(id: string): CardInst | null {
    if (!this.s.purchase[id]) return null;
    this.s.purchase[id]--;
    return this.inst(id);
  }

  /** 拿 1 张护符（taker：拿到护符的角色，缺省为当前角色） */
  takeTalisman(taker: Player = this.cur): CardInst | null {
    // 大灾变：护符改为面朝下的护符牌堆，每张不同
    const deck = this.s.decks.ctalisman;
    if (deck) {
      if (deck.length) return this.inst(deck.splice(this.rand(deck.length), 1)[0]);
      // 唯一护符：不在牌堆里时，从持有它的角色手里或它所在的格子上拿走
      for (const h of REG.hooks) {
        const t = h.seizeTalisman?.(this, taker);
        if (t !== undefined) return t;
      }
      return null;
    }
    if (this.s.talismans <= 0) return null;
    this.s.talismans--;
    return this.inst('talisman_card');
  }

  /** 其他在场的角色。事件结算期间，预知避开了它的角色（吉普赛人、星盘）不算在内 */
  others(p: Player) {
    return this.s.players.filter((q) => q !== p && alive(q) && !this.foreseen(q));
  }

  /** 在场的角色（同上，事件结算期间不含预知避开了它的角色） */
  living() {
    return this.s.players.filter((q) => alive(q) && !this.foreseen(q));
  }

  /** 正在结算的事件被这名角色预知避开了（D12） */
  private foreseen(q: Player): boolean {
    return (this.s.ext.foreseen as number[] | undefined)?.includes(q.seat) ?? false;
  }

  // =====================================================================
  // 生魂替身（W22）
  // =====================================================================

  /**
   * 生魂替身：p 被外部效果要求失去生命 / 命运 / 力量 / 智力，或弃掉自己的物品 / 随从 / 法术时，可以弃掉替身忽略整个效果。
   * what 是这次效果的说法（“失去 1 点力量”）；worth 是损失的估值（力量 / 智力 / 物品 / 随从每样 2，命运 / 法术每样 1），
   * AI 在 worth ≥ 2 时用。返回 true 表示效果被忽略（调用方跳过整个效果）。
   * 身上没有替身、或这次实际上没有损失（worth ≤ 0）时直接返回 false：不产生任何询问，也不动随机数。
   * 自愿花费 / 交换 / 献祭、超出上限自己选的丢弃、用完即弃、随从按自己卡面离开、被别人拿走都不经过这里
   */
  *fetchSave(p: Player, what: string, worth = 2): Gen<boolean> {
    if (worth <= 0 || !alive(p)) return false;
    const f = p.followers.find((x) => x.id === 'fetch');
    if (!f) return false;
    if (!(yield* this.yesNo(p.seat, `弃掉【生魂替身】，免掉这次${what}？`, '弃掉替身', '不用', [worth >= FETCH_WORTH ? 0.6 : -0.1, 0], { resp: { src: 'fetch' } }))) return false;
    yield* this.loseFollower(p, f, '生魂替身');
    this.log(`${p.name} 弃掉【生魂替身】，免掉了这次${what}`, { seat: p.seat });
    return true;
  }

  /** 被要求失去力量（生魂替身可以忽略）：只在真的会少力量时才问 */
  *forceStr(p: Player, n = 1): Gen {
    if (yield* this.fetchSave(p, `失去 ${n} 点力量`, strLoss(this, p, n) * 2)) return;
    this.loseStr(p, n);
  }

  /** 被要求失去智力（生魂替身可以忽略） */
  *forceCraft(p: Player, n = 1): Gen {
    if (yield* this.fetchSave(p, `失去 ${n} 点智力`, craftLoss(p, n) * 2)) return;
    yield* this.loseCraft(p, n);
  }

  // =====================================================================
  // 属性增减
  // =====================================================================

  gainStr(p: Player, n = 1) {
    if (p.toad > 0) p.tStr += n;
    else p.str += n;
    this.log(`${p.name} 获得 ${n} 点力量`, { kind: 'gain', seat: p.seat });
    for (const h of REG.hooks) h.afterGainStr?.(this, p, n);
  }

  /** 失去力量：只移除标记，不会低于印刷值 */
  loseStr(p: Player, n = 1) {
    if (p.objects.some((o) => o.id === 'nuadus_torc') && magicUsable(this.s, {}, p)) return void this.log(`【努阿达的项环】：${p.name} 的力量不会减少`, { seat: p.seat });
    if (p.toad > 0) p.tStr = Math.max(0, p.tStr - n);
    else if (p.str > 0) {
      p.str = Math.max(0, p.str - n);
      this.log(`${p.name} 失去 ${n} 点力量`, { kind: 'loss', seat: p.seat });
    }
  }

  *gainCraft(p: Player, n = 1): Gen {
    if (p.toad > 0) p.tCraft += n;
    else p.craft += n;
    this.log(`${p.name} 获得 ${n} 点智力`, { kind: 'gain', seat: p.seat });
    for (const h of REG.hooks) if (h.afterGainCraft) yield* h.afterGainCraft(this, p, n);
  }

  *loseCraft(p: Player, n = 1): Gen {
    if (p.toad > 0) p.tCraft = Math.max(0, p.tCraft - n);
    else if (p.craft > 0) {
      p.craft = Math.max(0, p.craft - n);
      this.log(`${p.name} 失去 ${n} 点智力`, { kind: 'loss', seat: p.seat });
    }
    yield* this.fixSpells(p);
  }

  gainGold(p: Player, n = 1) {
    p.gold += n;
    noteGold(this.s, p);
    this.log(`${p.name} 获得 ${n} 金币`, { kind: 'gain', seat: p.seat });
    if (n > 0) for (const h of REG.hooks) h.afterGainGold?.(this, p, n);
  }

  loseGold(p: Player, n = 1) {
    const k = Math.min(n, p.gold);
    if (k <= 0) return;
    p.gold -= k;
    this.log(`${p.name} 失去 ${k} 金币`, { kind: 'loss', seat: p.seat });
  }

  /** 林地：获得的命运是光明还是黑暗（没指定时跟随当前归属，黑暗归属得黑暗命运） */
  private fateSide(p: Player, kind?: 'light' | 'dark'): 'light' | 'dark' {
    if (!this.s.options.packs.includes('woodland')) return 'light';
    return kind ?? (bound(p) === 'dark' ? 'dark' : 'light');
  }

  gainFate(p: Player, n = 1, kind?: 'light' | 'dark') {
    if (p.path === 'ill_fated_path' || p.noFate) return void this.log(`【${p.noFate ? '命运弄人' : '不祥之途'}】：${p.name} 不能获得命运`, { seat: p.seat });
    if (REG.hooks.some((h) => h.blockFate?.(this, p))) return void this.log(`${p.name} 不能获得命运`, { seat: p.seat });
    const side = this.fateSide(p, kind);
    p.dark = darkFate(p) + (side === 'dark' ? n : 0);
    p.fate += n;
    this.log(`${p.name} 获得 ${n} 点${side === 'dark' && this.s.options.packs.includes('woodland') ? '黑暗' : this.s.options.packs.includes('woodland') ? '光明' : ''}命运`, { kind: 'gain', seat: p.seat });
    if (n > 0) for (const h of REG.hooks) h.afterGainFate?.(this, p, n);
  }

  /** 恢复命运到命运值 */
  replenishFate(p: Player, max = 99, kind?: 'light' | 'dark'): number {
    if (p.path === 'ill_fated_path' || p.noFate) return 0;
    if (REG.hooks.some((h) => h.blockFate?.(this, p))) return 0;
    const k = Math.min(max, Math.max(0, fateValue(p) - p.fate));
    if (k > 0) {
      p.dark = darkFate(p) + (this.fateSide(p, kind) === 'dark' ? k : 0);
      p.fate += k;
      this.log(`${p.name} 恢复 ${k} 点命运`, { kind: 'gain', seat: p.seat });
      for (const h of REG.hooks) h.afterGainFate?.(this, p, k);
    } else if (REG.ending[this.s.ending]?.fateOverflow && this.s.endingRevealed) {
      // 英雄崛起：命运已满时改为获得 1 点
      this.gainFate(p, 1, kind);
      return 1;
    }
    return k;
  }

  gainLife(p: Player, n = 1) {
    if (p.path === 'vile_path') return void this.log(`【污秽之途】：${p.name} 不能获得生命`, { seat: p.seat });
    if (REG.ending[this.s.ending]?.noHealing?.(this) || REG.hooks.some((h) => h.noHealing?.(this, p))) {
      this.log('已经有人登上王冠，不能再获得生命', { seat: p.seat });
      return;
    }
    p.lives += n;
    this.log(`${p.name} 获得 ${n} 条生命`, { kind: 'gain', seat: p.seat });
    for (const h of REG.hooks) h.afterGainLife?.(this, p, n, false);
  }

  /** 治疗：不超过生命值 */
  heal(p: Player, n = 99): number {
    if (p.path === 'vile_path') return 0;
    if (REG.ending[this.s.ending]?.noHealing?.(this) || REG.hooks.some((h) => h.noHealing?.(this, p))) return 0;
    const k = Math.min(n, Math.max(0, lifeValue(p) - p.lives));
    if (k > 0) {
      p.lives += k;
      this.log(`${p.name} 治疗了 ${k} 条生命`, { kind: 'gain', seat: p.seat });
      for (const h of REG.hooks) h.afterGainLife?.(this, p, k, true);
    }
    return k;
  }

  /**
   * 失去生命。armour：战斗失败失去的 1 点生命，可以用护甲抵消。
   * 每点生命都可以用守护法术抵消。生命归零立即阵亡。
   * rule：战斗落败时对手的规则——禁止使用物品 / 随从 / 法术的敌人（克雷尔、布卡、波尔杜），保命的物品 / 随从 / 法术也不能用
   */
  *loseLife(p: Player, n: number, why: string, opts: LoseOpts = {}): Gen<number> {
    let lost = 0;
    // 生魂替身：同一次失去生命只问一次（拒绝之后后面的几条不再问）
    let fetchAsked = !!opts.fetchAsked;
    const noObj = !!opts.rule?.noObjects;
    const noFol = !!opts.rule?.noFollowers;
    // 扩展：死亡契约（转嫁）、守护护符（内域每回合至多 1 条）、医疗包（掷 6 防止）
    for (const h of REG.hooks) if (h.beforeLoseLife && n > 0 && alive(p)) n = yield* h.beforeLoseLife(this, p, n, why, opts);
    for (let i = 0; i < n && alive(p); i++) {
      // 每次失去生命只能用一件盔甲掷骰
      let armourTried = false;
      if (opts.armour && n === 1 && !noArmourChar(p)) {
        const best = bestArmour(this, p);
        if (best) {
          armourTried = true;
          // 角斗士、圣油长袍：护甲检定 +1
          const plus = (isChar(p, 'gladiator') ? 1 : 0) + (p.objects.some((o) => o.id === 'anointed_robe') && magicUsable(this.s, {}, p) ? 1 : 0);
          const need = armourNeed(best.id) - plus;
          const [d] = yield* this.roll(p, 1, `${cardName(best.id)}抵挡${plus ? `（+${plus}）` : ''}`, { rate: (x) => (x[0] >= need ? 1 : -1) });
          if (d >= need) {
            this.log(`【${cardName(best.id)}】挡住了这次伤害（掷出 ${d}，需要 ${need} 以上）`, { seat: p.seat });
            continue;
          }
          this.log(`【${cardName(best.id)}】没能挡住（掷出 ${d}，需要 ${need} 以上）`, { seat: p.seat });
        }
      }
      // 护法头盔（6）/ 镜盾（5–6）：灵能战斗失败时的“盔甲”
      if (opts.psychic && n === 1 && !noArmourChar(p)) {
        const ps = p.objects.find((o) => kindOf(o.id) === 'mirror_shield') ?? p.objects.find((o) => o.id === 'helm_of_warding');
        if (ps) {
          armourTried = true;
          const need = kindOf(ps.id) === 'mirror_shield' ? 5 : 6;
          const [d] = yield* this.roll(p, 1, `${cardName(ps.id)}抵挡`, { rate: (x) => (x[0] >= need ? 1 : -1) });
          if (d >= need) {
            this.log(`【${cardName(ps.id)}】挡住了这次伤害（掷出 ${d}，需要 ${need} 以上）`, { seat: p.seat });
            continue;
          }
          this.log(`【${cardName(ps.id)}】没能挡住（掷出 ${d}，需要 ${need} 以上）`, { seat: p.seat });
        }
      }
      // 殉道圣徒：战败时弃掉他代替失去生命
      const martyr = opts.fight && !noFol ? p.followers.find((f) => f.id === 'hieromartyr') : undefined;
      if (martyr && (yield* this.yesNo(p.seat, '要不要让【殉道圣徒】替你挡下这次伤害？', '让他牺牲', '不用', [p.lives <= 2 ? 1 : 0.3, 0], { resp: { src: 'hieromartyr', stakes: lifeStakes(p) } }))) {
        yield* this.loseFollower(p, martyr, '殉道圣徒');
        this.log(`【${cardName(martyr.id)}】代 ${p.name} 牺牲了`, { seat: p.seat });
        continue;
      }
      // 信仰之盾（盔甲）：战斗或灵能战斗落败要失去生命时掷 5–6 免伤；这次已用别的盔甲掷过骰就不能再用
      const faith = p.objects.find((o) => o.id === 'shield_of_faith');
      if (opts.fight && !armourTried && faith && !noArmourChar(p) && magicUsable(this.s, {}, p) && !noObj && !opts.rule?.noArmour && REG.hooks.every((h) => h.armourOk?.(this, p, faith) ?? true)) {
        const plus = (isChar(p, 'gladiator') ? 1 : 0) + (p.objects.some((o) => o.id === 'anointed_robe') ? 1 : 0);
        const [d] = yield* this.roll(p, 1, `信仰之盾抵挡${plus ? `（+${plus}）` : ''}`, { rate: (x) => (x[0] + plus >= 5 ? 1 : -1) });
        if (d + plus >= 5) {
          this.log(`【${cardName(faith.id)}】挡住了这次伤害（掷出 ${d}${plus ? `+${plus}` : ''}，需要 5 以上）`, { seat: p.seat });
          continue;
        }
        this.log(`【${cardName(faith.id)}】没能挡住（掷出 ${d}${plus ? `+${plus}` : ''}，需要 5 以上）`, { seat: p.seat });
      }
      // 生魂替身：弃掉它忽略这次效果——这次还没抵掉的生命一并免掉
      const fetch = noFol || fetchAsked ? undefined : p.followers.find((f) => f.id === 'fetch');
      if (fetch) fetchAsked = true;
      if (fetch && (yield* this.yesNo(p.seat, `弃掉【生魂替身】，免掉这次失去 ${n - i} 条生命？`, '弃掉替身', '不用', [p.lives <= 2 ? 1 : 0.3, 0], { resp: { src: 'fetch', stakes: lifeStakes(p, n - i) } }))) {
        yield* this.loseFollower(p, fetch, '生魂替身');
        this.log(`【${cardName(fetch.id)}】代 ${p.name} 承受了这次伤害`, { seat: p.seat });
        break;
      }
      // 不朽者（天命）：每轮一次，花 1 点黑暗命运防止失去 1 条生命
      if (destiniesOf(p).includes('the_immortal') && spendDark(p) > 0 && this.s.ext[`immortal${p.seat}`] !== this.s.round
        && (yield* this.yesNo(p.seat, '【不朽者】：要不要花 1 点黑暗命运，免掉这次失去生命？', '花命运', '不用', [p.lives <= 2 ? 1 : 0.4, 0], { resp: { src: 'the_immortal', stakes: lifeStakes(p) } }))) {
        this.s.ext[`immortal${p.seat}`] = this.s.round;
        // 天选者没有黑暗命运时花光明命运
        p.dark = Math.max(0, darkFate(p) - 1);
        p.fate--;
        this.log(`【${cardName('the_immortal')}】：${p.name} 花 1 点黑暗命运，没有失去生命`, { seat: p.seat });
        continue;
      }
      // 琉璃守卫（任务奖励）：用牌上的 4 条生命代替
      if (p.rewards?.includes('qr_glass_guardians')) {
        const k = `glass${p.seat}`;
        const left = (this.s.ext[k] as number | undefined) ?? 4;
        if (left > 0 && (yield* this.yesNo(p.seat, `要不要用【琉璃守卫】上的生命顶替？（还剩 ${left} 条）`, '用', '不用', [1, 0], { resp: { src: 'qr_glass_guardians', stakes: lifeStakes(p) } }))) {
          this.s.ext[k] = left - 1;
          this.log(`【${cardName('qr_glass_guardians')}】代 ${p.name} 承受了这次伤害（还剩 ${left - 1}）`, { seat: p.seat });
          if (left - 1 <= 0) {
            p.rewards = p.rewards.filter((x) => x !== 'qr_glass_guardians');
            delete this.s.ext[k];
            this.log('【琉璃守卫】碎了', { seat: p.seat });
          }
          continue;
        }
      }
      // 守护之戒：战斗或灵能战斗落败时弃掉它代替失去生命
      const ring = opts.fight && !noObj ? p.objects.find((o) => o.id === 'ring_of_protection') : undefined;
      if (ring && magicUsable(this.s, {}, p) && (yield* this.yesNo(p.seat, '要不要弃掉【守护之戒】，顶替这条生命？', '弃掉戒指', '不用', [p.lives <= 2 ? 1 : 0.4, 0], { resp: { src: 'ring_of_protection', stakes: lifeStakes(p) } }))) {
        p.objects = p.objects.filter((o) => o !== ring);
        this.discard(ring, p);
        this.log(`${p.name} 弃掉【${cardName(ring.id)}】，代替失去这条生命`, { seat: p.seat });
        continue;
      }
      // 晨曦石：用石上的 2 条生命代替
      const dawn = noObj ? undefined : p.objects.find((o) => o.id === 'dawnstone' && (o.n ?? 2) > 0);
      if (dawn && magicUsable(this.s, {}, p) && (yield* this.yesNo(p.seat, `要不要用【晨曦石】上的生命顶替？（还剩 ${dawn.n ?? 2} 条）`, '用晨曦石', '不用', [1, 0], { resp: { src: 'dawnstone', stakes: lifeStakes(p) } }))) {
        dawn.n = (dawn.n ?? 2) - 1;
        this.log(`【${cardName(dawn.id)}】代 ${p.name} 承受了这次伤害（还剩 ${dawn.n}）`, { seat: p.seat });
        if (dawn.n <= 0) {
          p.objects = p.objects.filter((o) => o !== dawn);
          this.discard(dawn, p);
          this.log('【晨曦石】碎了', { seat: p.seat });
        }
        continue;
      }
      // 扩展：替身生命（自画像）、牧师弃 1 点命运、军阀弃征召随从、忠诚维齐尔改失智力……防止失去生命
      let saved = false;
      for (const h of REG.hooks) if (!saved && h.saveLife) saved = yield* h.saveLife(this, p, why, opts);
      if (saved) continue;
      if (!opts.rule?.noSpells && (yield* preserve(this, p, why))) continue;
      // 凤凰药水：失去最后一条生命时恢复全部生命
      const phoenix = p.lives === 1 && !noObj ? p.objects.find((o) => o.id === 'phoenix_potion') : undefined;
      if (phoenix && magicUsable(this.s, {}, p) && (yield* this.yesNo(p.seat, '就要失去最后 1 条生命了：要不要喝下【凤凰药水】，把生命全部恢复？', '喝', '不喝', [1, 0], { resp: { src: 'phoenix_potion', stakes: 'high' } }))) {
        p.objects = p.objects.filter((o) => o !== phoenix);
        this.discard(phoenix, p);
        p.lives = Math.max(p.lives, lifeValue(p));
        this.log(`${p.name} 浴火重生，恢复了全部生命`, { kind: 'gain', seat: p.seat });
        continue;
      }
      // 即将失去最后 1 条生命：“随时”类的牌（圣约瑟芬、治疗药水……）可以先用
      if (p.lives === 1) yield* anyTimeWindow(this, [p], { at: 'lethal', rule: opts.rule });
      p.lives--;
      lost++;
      noteAdd(this.s, p, 'hurt');
      this.log(`${p.name} 失去 1 条生命（${why}）`, { kind: 'loss', seat: p.seat });
      // 生命药剂：失去生命时可以喝
      const elixir = noObj ? undefined : p.objects.find((o) => o.id === 'elixir_of_life');
      if (elixir && p.lives > 0 && magicUsable(this.s, {}, p) && (yield* this.yesNo(p.seat, '要不要喝一口【生命药剂】？（掷 1 颗骰：1 药剂喝光，2 再失去 1 条生命，3 没效果，4–5 治疗 1 条，6 治疗 2 条）', '喝', '不喝', [p.lives <= 2 ? 0.4 : 0.1, 0], { resp: { src: 'elixir_of_life' } }))) {
        const [d] = yield* this.roll(p, 1, '生命药剂', { rate: (x) => [0, -0.5, -1, 0, 0.5, 0.5, 1][x[0]] });
        if (d === 1) {
          p.objects = p.objects.filter((o) => o !== elixir);
          this.discard(elixir, p);
        } else if (d === 2) {
          p.lives--;
          noteAdd(this.s, p, 'hurt');
          this.log(`${p.name} 又失去 1 条生命（生命药剂）`, { kind: 'loss', seat: p.seat });
        } else if (d >= 4) this.heal(p, d === 6 ? 2 : 1);
      }
      if (p.lives <= 0) {
        yield* this.die(p, why);
        break;
      }
    }
    if (lost) for (const h of REG.hooks) if (h.afterLoseLife) yield* h.afterLoseLife(this, p, lost);
    return lost;
  }

  /** 阵亡：物品、随从、金币留在格上，其余回到牌堆 */
  *die(p: Player, why: string): Gen {
    for (const h of REG.hooks) if (h.onDeath) yield* h.onDeath(this, p);
    const sp = this.s.spaces[p.space];
    this.log(`${p.name} 的${charName(p)}阵亡了（${why}）`, { kind: 'warn', seat: p.seat });
    noteDeath(this.s, p, why);
    for (const o of p.objects) sp.cards.push(o);
    for (const f of p.followers) {
      if (f.raised || f.charmed || f.id === 'cursed_by_a_hag' || f.id === 'poltergeist') this.discard(f);
      else sp.cards.push(f);
    }
    sp.gold += p.gold;
    for (const c of [...p.spells, ...p.trophies]) this.discard(c);
    // 没完成的任务卡放回任务牌堆
    if (p.quest && this.s.ending !== 'end_warlock_quests') returnQuest(this, p.quest.id);
    Object.assign(p, {
      objects: [], followers: [], spells: [], trophies: [], gold: 0, str: 0, craft: 0, fate: 0, lives: 0, toad: 0, tStr: 0, tCraft: 0,
      quest: this.s.ending === 'end_warlock_quests' ? p.quest : null, next: null, enslaved: false, inner: null, back: false, miss: 0, potion: 0,
    });
    p.char = null;
    if ((this.s.crownReached && REG.ending[this.s.ending]?.deathIsFinal !== false) || this.s.options.raceToCrown) {
      p.out = true;
      this.log(`${p.name} 出局`, { kind: 'warn', seat: p.seat });
    }
    this.checkWin();
    if (p.seat === this.s.active) throw new EndTurn('阵亡');
  }

  checkWin() {
    const left = this.s.players.filter((q) => !q.out);
    if (left.length <= 1) throw new GameOver(left[0]?.seat ?? null, '其他角色全部出局');
  }

  // ---------- 法术、物品上限 ----------

  *gainSpell(p: Player, n = 1): Gen {
    if (p.toad > 0) return;
    const gotAll: CardInst[] = [];
    for (let i = 0; i < n; i++) {
      const c = this.drawSpellCard();
      if (!c) return;
      let got = c;
      if ((isChar(p, 'philosopher') || p.followers.some((f) => f.id === 'familiar'))
        && !(yield* this.yesNo(p.seat, `抽到法术【${cardName(c.id)}】，要不要留下？（不要就弃掉重抽 1 张，新抽的必须留下）`, '留下', '重抽', [0.3, 0], { resp: { def: 'yes', src: isChar(p, 'philosopher') ? 'char:philosopher' : 'familiar' } }))) {
        this.discard(c, p);
        const r = this.drawSpellCard();
        if (!r) return;
        got = r;
      }
      p.spells.push(got);
      gotAll.push(got);
      this.log(`${p.name} 获得 1 个法术`, { kind: 'gain', seat: p.seat });
      this.log(`你获得了法术【${cardName(got.id)}】`, { to: p.seat, card: got.id });
    }
    for (const h of REG.hooks) if (h.afterGainSpell) yield* h.afterGainSpell(this, p, n, gotAll);
    yield* this.fixSpells(p);
  }

  /** 补满法术 */
  *fillSpells(p: Player): Gen {
    const k = spellLimit(this.s, p) - p.spells.length;
    if (k > 0) yield* this.gainSpell(p, k);
  }

  /** 法术超出上限：立即弃到上限 */
  *fixSpells(p: Player, glade = false): Gen {
    while (p.spells.length > spellLimit(this.s, p, { glade })) {
      const v = yield* this.ask(p.seat, 'drop', `法术超过上限（${spellLimit(this.s, p, { glade })} 个），弃掉 1 个`, p.spells.map((c) => ({ v: String(c.uid), label: cardName(c.id) })));
      const c = p.spells.find((x) => String(x.uid) === v)!;
      p.spells = p.spells.filter((x) => x !== c);
      this.discard(c, p);
      this.log(`${p.name} 弃掉了 1 个法术`, { seat: p.seat });
    }
  }

  /** 物品超出携带上限：选择留在格上的 */
  *fixObjects(p: Player): Gen {
    // 盗贼公会：谕令王冠上的角色可以携带任意件物品
    if (p.space === 'crown' && this.s.ending === 'end_thieves_guild') return;
    while (objectLoad(p) > capacity(p)) {
      // 受诅咒的物品不能抛弃
      const list = p.objects.filter((c) => !protectedObj(c) && !isCursed(c.id));
      if (!list.length) break;
      const v = yield* this.ask(p.seat, 'drop', `物品超过携带上限（${capacity(p)} 件），选 1 件留在这一格`, list.map((c) => ({ v: String(c.uid), label: cardName(c.id) })));
      const c = p.objects.find((x) => String(x.uid) === v)!;
      this.ditch(p, c);
    }
  }

  /** 丢下物品或随从：正面朝上放在所在格，本回合不能捡回 */
  ditch(p: Player, c: CardInst) {
    c.pouched = false;
    if (c.id === 'concealed_pouch') for (const o of p.objects) o.pouched = false;
    p.objects = p.objects.filter((x) => x !== c);
    p.followers = p.followers.filter((x) => x !== c);
    if (c.raised || c.charmed) {
      this.discard(c);
      return;
    }
    this.s.spaces[p.space].cards.push(c);
    p.ditched.push(c.uid);
    this.log(`${p.name} 把【${cardName(c.id)}】留在了${spaceName(p.space)}`, { seat: p.seat, card: c.id });
    for (const h of REG.hooks) h.afterDitch?.(this, p, c);
  }

  /** 获得一件物品或随从（检查能否拥有、上限、特殊卡）。拿不了的放在所在格。 */
  *give(p: Player, c: CardInst): Gen<boolean> {
    const d = CARD[c.id];
    c.pouched = false;
    c.auto = undefined;
    const k = kindOf(c.id);
    if (k === 'bag_of_gold' || k === 'two_bags_of_gold' || k === 'three_bags_of_gold') {
      // 寻金器 +2；藏宝图 +1
      this.gainGold(p, (k === 'bag_of_gold' ? 1 : k === 'two_bags_of_gold' ? 2 : 3) + (p.objects.some((o) => o.id === 'gold_seeker') && magicUsable(this.s, {}, p) ? 2 : 0) + (p.objects.some((o) => o.id === 'treasure_map_highland') ? 1 : 0));
      this.discard(c);
      return true;
    }
    if (!canOwn(p, c.id)) {
      this.log(`${p.name} 是${ALIGN_ZH[p.align]}角色，不能拥有【${d.name}】`, { seat: p.seat });
      this.s.spaces[p.space].cards.push(c);
      return false;
    }
    for (const h of REG.hooks) if (h.beforeGain && !(yield* h.beforeGain(this, p, c))) return false;
    if (d.type === 'follower') {
      if (hasFol(p, 'cursed_by_a_hag') && c.id !== 'cursed_by_a_hag') {
        this.log(`${p.name} 被老妖婆缠着，不能有其他随从`, { seat: p.seat });
        this.s.spaces[p.space].cards.push(c);
        return false;
      }
      p.followers.push(c);
    } else p.objects.push(c);
    this.log(`${p.name} 获得【${d.name}】`, { kind: 'gain', seat: p.seat, card: c.id });
    if (isTalismanId(c.id)) tallyOf(this.s, p.seat).talismans++;
    if (REG.onGain[c.id]) yield* REG.onGain[c.id](this, p, c);
    for (const h of REG.hooks) if (h.afterGain) yield* h.afterGain(this, p, c);
    yield* this.fixObjects(p);
    yield* this.fixSpells(p);
    return true;
  }

  /** 改变阵营（每回合最多一次）；阵营不允许的物品立即丢下 */
  setAlign(p: Player, a: Alignment): boolean {
    if (p.align === a) return false;
    // 结局锁定阵营（持光者）
    if (REG.ending[this.s.ending]?.onAlign?.(this, p, a)) return false;
    // 天界使者始终善良、附身者始终邪恶：变向另一极时还要失去 1 条生命（回合结束时结算）
    const fixed = isChar(p, 'celestial') ? 'good' : isChar(p, 'possessed') ? 'evil' : null;
    if (fixed) {
      if (a !== 'neutral') this.s.ext[`alignHurt${p.seat}`] = ((this.s.ext[`alignHurt${p.seat}`] as number | undefined) ?? 0) + 1;
      this.log(`${p.name} 的阵营不会改变`, { seat: p.seat });
      return false;
    }
    if (isChar(p, 'knight') || isChar(p, 'dark_cultist')) {
      this.log(`${p.name} 的阵营不会改变`, { seat: p.seat });
      return false;
    }
    if (p.alignTurn === this.s.turn) {
      this.log(`${p.name} 这回合已经换过阵营，不能再换`, { seat: p.seat });
      return false;
    }
    p.align = a;
    p.alignTurn = this.s.turn;
    this.log(`${p.name} 变成${ALIGN_ZH[a]}阵营`, { kind: 'warn', seat: p.seat });
    for (const o of [...p.objects]) if (!canOwn(p, o.id)) this.ditch(p, o);
    return true;
  }

  /** 变成蟾蜍 3 回合：物品、随从、金币留在格上 */
  toadify(p: Player) {
    if (p.objects.some((o) => o.id === 'nuadus_torc') && magicUsable(this.s, {}, p)) return void this.log(`【努阿达的项环】：${p.name} 不会变成蟾蜍`, { seat: p.seat });
    // 变异者（大灾变角色）：要变成蟾蜍时可以改为失去 1 条生命（只剩 1 条时宁可变蟾蜍）
    if (isChar(p, 'mutant') && p.lives > 1) {
      p.lives--;
      return void this.log(`${p.name} 用变异抵挡了变形，失去 1 条生命`, { kind: 'loss', seat: p.seat });
    }
    const sp = this.s.spaces[p.space];
    for (const o of p.objects) sp.cards.push(o);
    for (const f of p.followers) {
      if (f.raised || f.charmed) this.discard(f);
      else sp.cards.push(f);
    }
    sp.gold += p.gold;
    p.objects = [];
    p.followers = [];
    p.gold = 0;
    p.toad = 3;
    p.tStr = 0;
    p.tCraft = 0;
    this.log(`${p.name} 变成了蟾蜍（3 回合）`, { kind: 'warn', seat: p.seat });
  }

  /** 移动到另一格（传送等）。调用方随后 throw new Moved(...) */
  moveTo(p: Player, space: string, how: string) {
    p.space = space;
    p.inner = null;
    p.back = false;
    this.log(`${p.name} ${how}到了${spaceName(space)}`, { kind: 'move', seat: p.seat, space });
    noteRegion(this.s, p, space);
  }

  // =====================================================================
  // 主流程
  // =====================================================================

  private *main(): Gen {
    const s = this.s;
    if ((this.setup.v ?? 1) >= 2) {
      shuffle(s, s.adventure);
      shuffle(s, s.dungeonDeck);
      shuffle(s, s.spellDeck);
    }
    // 教学剧本：把指定的牌挪到冒险牌堆顶（数组末尾是顶，第一个最先抽到）
    const top = this.setup.script?.adventure;
    if (top) {
      for (const id of top) {
        const i = s.adventure.lastIndexOf(id);
        if (i >= 0) s.adventure.splice(i, 1);
      }
      s.adventure.push(...[...top].reverse());
    }
    // 结局：标准谕令术，或从启用的扩展结局里随机 / 指定
    const pool = Object.values(REG.ending).filter((e) => s.options.packs.includes(e.pack) && !(s.options.endingHidden && e.revealedOnly) && !(!s.options.endingHidden && e.hiddenOnly) && (e.requires ?? []).every((x) => s.options.packs.includes(x)));
    if (s.options.ending === 'random' && pool.length) {
      s.ending = pool[this.rand(pool.length)].id;
      s.endingRevealed = !s.options.endingHidden;
    } else if (REG.ending[s.options.ending] && s.options.packs.includes(REG.ending[s.options.ending].pack)) s.ending = s.options.ending;
    if (s.ending !== 'command') this.log(s.endingRevealed ? `本局结局：【${REG.ending[s.ending].name}】` : '本局结局先盖着，等有人登上谕令王冠时揭晓', { kind: 'warn' });
    for (const h of REG.hooks) if (h.setup) yield* h.setup(this);
    yield* this.pickCharacters();
    // 教学剧本：开局状态覆盖
    if (this.setup.script?.start) this.applyStart(this.setup.script.start);
    // 冰霜之地：任务卡改为抽牌堆顶，先洗匀
    if (s.options.packs.includes('frostmarch')) shuffle(s, s.quests);
    const end = REG.ending[s.ending];
    if (end?.setup) yield* end.setup(this);
    s.phase = 'play';
    const script = this.setup.script;
    for (;;) {
      const p = this.cur;
      s.turn++;
      tallyOf(s, p.seat).turns++;
      // 教学剧本：跳过的座位原地休息
      if (script?.idle?.includes(p.seat)) {
        this.log(`—— ${p.name}（${charName(p)}）的回合 ——`, { kind: 'turn', seat: p.seat });
        this.log(`${p.name} 这回合原地休息`, { seat: p.seat });
      } else yield* turn(this, p);
      // 教学剧本：走到里程碑就结束
      if (script?.end && p.seat === script.end.seat && tallyOf(s, p.seat).turns >= script.end.turns) throw new GameOver(p.seat, script.end.reason);
      // 对局统计：回合结束时记下属性最高值和所在区域
      for (const q of s.players) noteStats(s, q);
      if (alive(p)) noteRegion(s, p, p.space);
      this.checkWin();
      if (s.extraTurns > 0) {
        s.extraTurns--;
        continue;
      }
      // 别人送来的额外回合（窃时）：插在当前位置之后，不打乱顺序
      const bonus = s.ext.bonusTurn as number | undefined;
      if (bonus !== undefined && !s.players[bonus].out) {
        delete s.ext.bonusTurn;
        const back = s.active;
        s.active = bonus;
        s.turn++;
        yield* turn(this, s.players[bonus]);
        this.checkWin();
        s.active = back;
      }
      // 轮到左手边（下一个座位）
      let next = s.active;
      do {
        next = (next + 1) % s.players.length;
        if (next === 0) s.round++;
      } while (s.players[next].out);
      s.active = next;
    }
  }

  private *pickCharacters(): Gen {
    const s = this.s;
    // 教学剧本：角色定死，不选
    const fixed = this.setup.script?.chars;
    if (fixed) {
      for (const p of s.players) yield* this.startCharacter(p, fixed[p.seat]);
      return;
    }
    const cf = REG.ending[s.ending]?.charFilter;
    const pool = shuffle(s, CHARACTERS.filter((c) => s.options.packs.includes(c.pack) && (!cf || cf(c.id))).map((c) => c.id));
    const n = s.options.charPick === 'choose3' ? Math.max(1, Math.min(3, Math.floor(pool.length / s.players.length))) : 1;
    const offers = s.players.map(() => pool.splice(0, n));
    const decs: Decision[] = s.players.map((p, i) => ({
      seat: p.seat,
      tag: 'pickChar',
      prompt: n > 1 ? '选一个角色' : '你的角色',
      options: offers[i].map((id) => ({ v: id, label: CHARACTER[id].name, hint: charHint(id) })),
    }));
    const picks = yield* this.askAll(decs);
    picks.forEach((id, i) => {
      // 没选的放回，阵亡后还能抽到
      for (const o of offers[i]) if (o !== id) pool.push(o);
    });
    for (const p of s.players) yield* this.startCharacter(p, picks[p.seat]);
  }

  /** 新角色登场（开局 / 阵亡后换角色） */
  *startCharacter(p: Player, id: string): Gen {
    const c = CHARACTER[id];
    p.char = id;
    p.used.push(id);
    // 大灾变版图：起始格换成同名格（基础版的城堡 m15 → 大灾变的 m1 等）
    p.space = this.s.options.packs.includes('cataclysm') ? CATACLYSM_FROM_BASE[c.start] ?? c.start : c.start;
    p.lives = c.life;
    p.fate = c.fate;
    p.dark = 0;
    p.gold = c.gold ?? 1;
    p.align = c.align;
    p.str = 0;
    p.craft = 0;
    this.log(`${p.name} 选了${c.name}，从${spaceName(c.start)}出发`, { kind: 'turn', seat: p.seat, space: c.start });
    noteRegion(this.s, p, p.space);
    if (this.s.options.bonusStat) {
      const v = yield* this.ask(p.seat, 'bonus', '开局多拿 1 点：力量还是智力？', [
        { v: 'str', label: '力量', rate: c.str <= c.craft ? 0.1 : 0.2 },
        { v: 'craft', label: '智力', rate: c.craft > c.str ? 0.2 : 0.1 },
      ]);
      if (v === 'str') p.str++;
      else p.craft++;
    }
    if (c.spells) yield* this.gainSpell(p, c.spells);
    for (const id of c.items ?? []) {
      const it = this.takePurchase(id);
      if (it) yield* this.give(p, it);
    }
    for (const h of REG.hooks) if (h.charStart) yield* h.charStart(this, p);
  }

  /** 教学剧本：把各座位改成剧本写好的开局状态（不消耗随机数） */
  private applyStart(list: NonNullable<NonNullable<GameSetup['script']>['start']>) {
    const s = this.s;
    const fromAdventure = (id: string): CardInst => {
      const i = s.adventure.lastIndexOf(id);
      if (i >= 0) s.adventure.splice(i, 1);
      return this.inst(id);
    };
    list.forEach((st, seat) => {
      const p = s.players[seat];
      const c = p && charDef(p);
      if (!st || !c) return;
      if (st.space) {
        p.space = st.space;
        p.inner = SPACE[st.space]?.region === 'inner' ? { done: true } : null;
        noteRegion(s, p, p.space);
      }
      if (st.str !== undefined) p.str = st.str - c.str;
      if (st.craft !== undefined) p.craft = st.craft - c.craft;
      if (st.lives !== undefined) p.lives = st.lives;
      if (st.fate !== undefined) p.fate = st.fate;
      if (st.gold !== undefined) p.gold = st.gold;
      if (st.align) p.align = st.align;
      for (const id of st.objects ?? []) p.objects.push(id.startsWith('p_') ? this.takePurchase(id) ?? this.inst(id) : fromAdventure(id));
      for (let k = 0; k < (st.talismans ?? 0); k++) {
        const t = this.takeTalisman(p);
        if (t) p.objects.push(t);
      }
      for (const id of st.trophies ?? []) p.trophies.push(fromAdventure(id));
    });
  }

  /** 阵亡后换新角色：从未用过的角色里抽 */
  *respawn(p: Player): Gen {
    const used = new Set(this.s.players.flatMap((q) => [...q.used, ...(q.char ? [q.char] : [])]));
    const cf = REG.ending[this.s.ending]?.charFilter;
    const pool = shuffle(this.s, CHARACTERS.filter((c) => this.s.options.packs.includes(c.pack) && !used.has(c.id) && (!cf || cf(c.id))).map((c) => c.id));
    if (!pool.length) {
      p.out = true;
      this.log(`没有可用的角色了，${p.name} 出局`, { kind: 'warn', seat: p.seat });
      this.checkWin();
      return;
    }
    const offer = pool.slice(0, this.s.options.charPick === 'choose3' ? 3 : 1);
    const id = yield* this.ask(p.seat, 'pickChar', '选一个新角色', offer.map((x) => ({ v: x, label: CHARACTER[x].name, hint: charHint(x) })));
    yield* this.startCharacter(p, id);
  }
}

export function charName(p: Player) {
  const c = charDef(p);
  if (!c) return '（无角色）';
  return p.toad > 0 ? `${c.name}（蟾蜍）` : c.name;
}

function charHint(id: string) {
  const c = CHARACTER[id];
  return `力量 ${c.str} 智力 ${c.craft} 生命 ${c.life} 命运 ${c.fate} · ${ALIGN_ZH[c.align]} · ${SPACE[c.start].name}出发`;
}

// 魔法盾 4–6、魔法头盔 5–6（战斗中失去生命时）
// 尖刺盾（大灾变）：战斗落败要失去生命时 5–6 免伤
const ARMOUR_NEED: Record<string, number> = { armour: 4, shield: 5, helmet: 6, magic_shield: 4, magic_helmet: 5, armour_of_humility: 3, spiked_shield: 5 };
export const armourNeed = (id: string) => ARMOUR_NEED[kindOf(id)] ?? 7;

function bestArmour(g: Game, p: Player): CardInst | null {
  let best: CardInst | null = null;
  if (noArmourChar(p)) return null;
  // 工匠的自动随从：盔甲照常可用
  for (const o of [...p.objects, ...p.followers.filter((f) => f.auto)]) if (ARMOUR_NEED[kindOf(o.id)] && (!best || armourNeed(o.id) < armourNeed(best.id))
    // 扩展：这件盔甲此刻不能用（黑龙：只能用魔法盔甲）
    && REG.hooks.every((h) => h.armourOk?.(g, p, o) ?? true)) best = o;
  return best;
}

/** 守护法术：抵消一次生命损失 */
function* preserve(g: Game, p: Player, why: string): Gen<boolean> {
  const sp = g.castables(p).find((c) => c.id === 'preservation' || c.id === 'restoration');
  if (!sp || !canCastNow(g, p)) return false;
  const ok = yield* g.yesNo(p.seat, `就要失去 1 条生命（${why}）了，要不要施放【${cardName(sp.id)}】抵消？`, '施放', '不施放', [p.lives <= 1 ? 1 : 0.3, 0], { resp: { src: sp.id, stakes: lifeStakes(p) } });
  if (!ok) return false;
  if (!(yield* castSpell(g, p, sp))) return false;
  g.log(`【${cardName(sp.id)}】保住了 ${p.name} 的生命`, { seat: p.seat });
  return true;
}

/** 此刻能否施法（蟾蜍、护身符、毁灭魔法、次数限制） */
export function canCastNow(g: Game, p: Player): boolean {
  const s = g.s;
  if (!alive(p) || p.toad > 0 || hasAmulet(s, p) || s.destroyMagic !== null || ((s.ext.deadMagic as number | undefined) ?? 0) > s.round) return false;
  // 扩展：伊夫利特女术士（没有别的法术可焚毁就不能施法）
  if (REG.hooks.some((h) => h.mayCast && !h.mayCast(g, p))) return false;
  if (p.seat === s.active) return p.cast < Math.max(p.castMax, 0);
  return p.cast < 1;
}

/**
 * 施放一个法术：移出手牌、问其他人是否反制。返回 false 表示被反制。
 * 女先知、巫师、魔杖：用掉最后一个法术后补一个。
 */
export function* castSpell(g: Game, p: Player, c: CardInst, keep = false, target?: Player): Gen<boolean> {
  for (const h of REG.hooks) if (h.beforeCast) yield* h.beforeCast(g, p, c);
  // 牌上载着的法术（法术石、远古之名）不是手里的法术：抄写员留不下它
  const fromHand = p.spells.includes(c);
  g.spendSpell(p, c);
  p.cast++;
  noteAdd(g.s, p, 'casts');
  // 抄写员：有 2 个以上法术时，施放后可以留下这个法术，改为弃掉另一个
  const scribe = !keep && fromHand && p.spells.length ? p.followers.find((f) => f.id === 'scribe') : undefined;
  let kept = false;
  if (scribe && (yield* g.yesNo(p.seat, `【抄写员】：要不要留下【${cardName(c.id)}】，改为弃掉另一个法术？（抄写员会随后离开）`, '留下', '不用', [0.3, 0], { resp: { src: 'scribe' } }))) {
    const v = yield* g.ask(p.seat, 'drop', '弃掉哪个法术？', p.spells.map((x) => ({ v: String(x.uid), label: cardName(x.id) })));
    const o = p.spells.find((x) => String(x.uid) === v)!;
    p.spells = p.spells.filter((x) => x !== o);
    g.discard(o, p);
    yield* g.loseFollower(p, scribe, '抄写员');
    kept = true;
    keep = true;
  }
  if (!keep) g.discard(c);
  g.log(`${p.name} 施放【${cardName(c.id)}】`, { kind: 'card', seat: p.seat, card: c.id });
  // 法术指环：封存的法术用掉后，指环随之消失
  if (c.ring !== undefined) {
    const ring = p.objects.find((o) => o.uid === c.ring);
    delete c.ring;
    if (ring) {
      p.objects = p.objects.filter((o) => o !== ring);
      g.discard(ring, p);
      g.log('【法术指环】里的法术用掉了，指环也跟着消失了', { seat: p.seat });
    }
  }
  delete g.s.ext.reflected;
  const countered = yield* counterWindow(g, p, cardName(c.id), target, c.id);
  if (kept) p.spells.push(c);
  if (!countered) for (const h of REG.hooks) if (h.afterCast) yield* h.afterCast(g, p, c);
  if (!keep) yield* grabSpell(g, p, c);
  if (!p.spells.length && alive(p) && p.toad === 0) {
    const wand = p.objects.some((o) => o.id === 'wand') && spellLimit(g.s, p) > 0;
    if (isChar(p, 'prophetess') || isChar(p, 'wizard') || isChar(p, 'conjurer') || wand || hasFol(p, 'glitter')) yield* g.gainSpell(p, 1);
  }
  // 小仙子：始终至少有 2 个法术
  if (isChar(p, 'sprite') && p.spells.length < 2 && alive(p)) yield* g.gainSpell(p, 2 - p.spells.length);
  return !countered;
}

/** 刚弃掉的法术：夺咒可以拿走；吉普赛人智力允许时也可以拿走 */
function* grabSpell(g: Game, caster: Player, c: CardInst): Gen {
  const s = g.s;
  if (s.spellDiscard[s.spellDiscard.length - 1] !== c.id) return;
  const callers = g.others(caster).filter((q) => g.castable(q, 'spell_call') && canCastNow(g, q));
  const gypsies = g.others(caster).filter((q) => isChar(q, 'gypsy') && q.spells.length < spellLimit(s, q) && !callers.includes(q));
  const who = [...callers, ...gypsies];
  if (!who.length) return;
  const ans = yield* g.askAll(who.map((q) => ({
    seat: q.seat,
    tag: 'spell' as const,
    prompt: `${caster.name} 用掉了【${cardName(c.id)}】，${callers.includes(q) ? '要不要施放【夺咒】把它拿走' : '要不要用吉普赛人的能力把它拿走'}？`,
    options: [{ v: 'yes', label: '拿走', rate: 0.5 }, { v: 'no', label: '不拿', rate: 0 }],
    resp: { def: 'no', src: callers.includes(q) ? 'spell_call' : 'char:gypsy' },
  })));
  const i = ans.indexOf('yes');
  if (i < 0) return;
  const q = who[i];
  if (callers.includes(q)) {
    const sc = g.castable(q, 'spell_call')!;
    // 施法限制（伊夫利特女术士：先焚毁另一个法术）
    for (const h of REG.hooks) if (h.beforeCast) yield* h.beforeCast(g, q, sc);
    g.spendSpell(q, sc);
    q.cast++;
    s.spellDiscard.push(sc.id);
  }
  s.spellDiscard.splice(s.spellDiscard.lastIndexOf(c.id), 1);
  q.spells.push(g.inst(c.id));
  g.log(`${q.name} 拿走了【${cardName(c.id)}】`, { kind: 'card', seat: q.seat, card: c.id });
  yield* g.fixSpells(q);
}

/** 反制窗口：持有反制法术的其他角色可以抵消刚施放的法术（含谕令术） */
export function* counterWindow(g: Game, caster: Player, what: string, target?: Player, id?: string): Gen<boolean> {
  // 扩展：被施法的角色可以先处理（镇尼血裔约束法术）
  if (target && target !== caster) for (const h of REG.hooks) if (h.spellTargeted && (yield* h.spellTargeted(g, caster, target, id))) return true;
  // 反制法术：抵消；反射：只对有目标的法术，把效果转回施法者身上
  // 驱散术（先驱者）：抵消，除非施法者弃掉 1 件魔法物品；扩展的反制法术（焚咒术，见下面的 counterOf）
  // 扩展的抵消（虚无者）
  for (const h of REG.hooks) if (h.counter && (yield* h.counter(g, caster, what, target))) return true;
  const counterOf = (q: Player) => g.castable(q, 'counterspell') ?? g.castable(q, 'dispellation')
    ?? REG.hooks.reduce<CardInst | undefined>((a, h) => a ?? h.counterSpell?.(g, q), undefined);
  const reflectOf = (q: Player) => (target && target !== caster ? g.castable(q, 'reflection') : undefined);
  const holders = g.others(caster).filter((q) => (counterOf(q) || reflectOf(q)) && canCastNow(g, q));
  if (!holders.length) return false;
  const answers = yield* g.askAll(holders.map((q) => {
    const opts: Option[] = [{ v: 'no', label: '不理会', rate: 0 }];
    if (counterOf(q)) opts.push({ v: 'counter', label: `施放【${cardName(counterOf(q)!.id)}】抵消它`, rate: what === '谕令术' ? 1 : q === target ? 0.4 : -0.2 });
    if (reflectOf(q)) opts.push({ v: 'reflect', label: '施放【反射】，把它弹回施法者', rate: q === target ? 0.6 : -0.3 });
    return { seat: q.seat, tag: 'spell' as const, prompt: `${caster.name} 施放了【${what}】${target ? `，目标是 ${target === q ? '你' : target.name}` : ''}`, options: opts, resp: { def: 'no', src: counterOf(q)?.id ?? 'reflection' } };
  }));
  const i = answers.findIndex((a) => a !== 'no');
  if (i < 0) return false;
  const q = holders[i];
  const reflect = answers[i] === 'reflect';
  const c = reflect ? reflectOf(q)! : counterOf(q)!;
  // 反制窗口里的法术同样受施法限制（伊夫利特女术士：先焚毁另一个法术）
  for (const h of REG.hooks) if (h.beforeCast) yield* h.beforeCast(g, q, c);
  g.spendSpell(q, c);
  q.cast++;
  g.discard(c);
  if (!q.spells.length && (isChar(q, 'prophetess') || isChar(q, 'wizard'))) yield* g.gainSpell(q, 1);
  if (reflect) {
    g.log(`${q.name} 施放【反射】，【${what}】转向了 ${caster.name}`, { kind: 'card', seat: q.seat, card: c.id });
    g.s.ext.reflected = true;
    return false;
  }
  if (c.id === 'dispellation') {
    // 受诅咒的魔法物品同样可以弃掉（先驱者 K4）；AI 乐于借机甩掉它
    const mo = caster.objects.filter((o) => CARD[o.id]?.type === 'magic');
    const v = mo.length ? yield* g.ask(caster.seat, 'drop', `【驱散术】要抵消你的【${what}】：要不要弃掉 1 件魔法物品保住它？`, [{ v: 'no', label: '不弃', rate: 0 }, ...mo.map((o) => ({ v: String(o.uid), label: `弃掉【${cardName(o.id)}】`, rate: what === '谕令术' ? 1 : isCursed(o.id) ? 0.3 : -0.4 }))], { resp: { def: 'no', src: 'dispellation' } }) : 'no';
    const o = mo.find((x) => String(x.uid) === v);
    if (o) {
      caster.objects = caster.objects.filter((x) => x !== o);
      g.discard(o, caster);
      g.log(`${caster.name} 弃掉【${cardName(o.id)}】，挡住了【驱散术】`, { seat: caster.seat });
      yield* g.fixSpells(caster);
      return false;
    }
  }
  g.log(`${q.name} 施放【${cardName(c.id)}】，抵消了【${what}】`, { kind: 'card', seat: q.seat, card: c.id });
  for (const h of REG.hooks) if (h.afterCounter) yield* h.afterCounter(g, caster, c, id);
  return true;
}

/** 花命运重掷：命运已经付掉，问扩展是否取消这次重掷（受诅者、断线术）。返回 true 表示取消 */
export function* fateRerollGate(g: Game, spender: Player, side: 'light' | 'dark', owner: Player | null): Gen<boolean> {
  for (const h of REG.hooks) if (h.fateReroll && (yield* h.fateReroll(g, spender, side, owner))) return true;
  return false;
}

/** 花命运重掷出新点数之后：扩展可以改最终点数（小精灵伙伴） */
export function* afterFateReroll(g: Game, spender: Player, side: 'light' | 'dark', owner: Player | null, die: number, rate?: (d: number) => number): Gen<number> {
  for (const h of REG.hooks) if (h.afterReroll) die = yield* h.afterReroll(g, spender, side, owner, die, rate);
  return die;
}

/** 刚施放的法术是否被反射了（调用方据此把目标换成施法者） */
export function takeReflected(g: Game): boolean {
  const r = !!g.s.ext.reflected;
  delete g.s.ext.reflected;
  return r;
}

export { strength, craft };
