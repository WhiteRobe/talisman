import type { Alignment } from '../data/types';

export type { Alignment } from '../data/types';

export type CharPick = 'random' | 'choose3';

export interface GameOptions {
  /** 战利品兑换所需点数 */
  trophy: 7 | 6 | 5 | 3;
  /** 先到谕令王冠者直接获胜 */
  raceToCrown: boolean;
  /** 角色分配：随机 1 个 / 3 选 1 */
  charPick: CharPick;
  /** 开局每人额外 1 点力量或智力（自选） */
  bonusStat: boolean;
  /** 启用的内容包 */
  packs: string[];
  /** 启用的扩展可选规则：'reaper' 死神棋子；'quests' 术士任务卡 */
  variants: string[];
  /** 结局：'command' 谕令术（标准）；'random' 从启用的结局里随机；或指定结局 id */
  ending: string;
  /** 随机结局是否暗置（有人抵达谕令王冠时才揭晓） */
  endingHidden: boolean;
}

export const DEFAULT_OPTIONS: GameOptions = { trophy: 7, raceToCrown: false, charPick: 'choose3', bonusStat: false, packs: ['base'], variants: [], ending: 'command', endingHidden: false };

export interface SeatSetup {
  name: string;
  ai?: boolean;
  /** AI 档位（只影响 AI 怎么选，不进引擎状态，回放不受影响）；缺省为冒险者 */
  aiLevel?: 'novice' | 'adventurer';
}

export interface GameSetup {
  seed: number;
  options: GameOptions;
  seats: SeatSetup[];
  /** 引擎版本：存档回放用 */
  v?: number;
  /** 剧本（只给教学关用）：预设骰子、牌堆顶、固定角色。不传时引擎行为和随机数消耗完全不变；它是 setup 的一部分，回放照样一致 */
  script?: GameScript;
}

/** 教学关的剧本：把要教的局面定死 */
export interface GameScript {
  /** 每个座位的固定角色（按座位号）：开局不再选角色 */
  chars?: string[];
  /** 预设骰子：依次作为每一颗 d6 的点数（移动、战斗、重掷……都算），用完后照常随机 */
  dice?: number[];
  /** 冒险牌堆顶：依次抽到这些牌（第一个最先抽到）。开局洗牌后从牌堆里挪到顶上，牌堆里没有就补一张 */
  adventure?: string[];
  /** 这些座位的回合直接跳过（教学关里的 AI 原地休息） */
  idle?: number[];
  /** 里程碑：某座位走完第 turns 个自己的回合后对局结束，算他获胜 */
  end?: { seat: number; turns: number; reason: string };
  /** 开局状态覆盖（按座位号，空位或不写的字段保持角色默认）：章节教学直接从成长后的局面开始。不消耗随机数 */
  start?: (ScriptStart | null | undefined)[];
}

/** 剧本开局：角色登场后直接改成这个样子 */
export interface ScriptStart {
  /** 起始格子；落在内域时视为已经站稳（下回合可以继续走） */
  space?: string;
  /** 力量 / 智力：不含物品加成的总值（角色卡底值 + 力量 / 智力标记） */
  str?: number;
  craft?: number;
  lives?: number;
  fate?: number;
  gold?: number;
  align?: Alignment;
  /** 物品：购买牌 id（p_ 开头）从购买牌堆拿，其余从冒险牌堆里挪出来（没有就补一张） */
  objects?: string[];
  /** 护符张数：从护符牌堆拿 */
  talismans?: number;
  /** 战利品：同样从冒险牌堆里挪出来 */
  trophies?: string[];
}

export type Choice = string;

export interface Option {
  v: Choice;
  label: string;
  /** 补充说明（界面小字） */
  hint?: string;
  /** 引擎估计的好坏（-1..1 左右），AI 参考；界面不显示 */
  rate?: number;
  /** 战斗前选项要用到的东西：对手禁止使用时（布卡 / 克雷尔 / 波尔杜 / 龙亡灵）引擎把这个选项去掉 */
  uses?: 'object' | 'weapon' | 'follower' | 'spell';
  /** 选了这一项之后的战斗胜率（开打、攻击某角色、重掷……）：只给界面看，引擎和 AI 不读它 */
  odds?: OddsBrief;
  /** 这一项要去见的人物的形象 id（“拜访谁”这类菜单）：只给界面看 */
  npc?: string;
}

/** 胜 / 平 / 负的概率 */
export interface Dist3 {
  win: number;
  tie: number;
  lose: number;
}

/** 挂在选项上的简要胜率（界面角标用） */
export interface OddsBrief extends Dist3 {
  /** 有算不准的因素：界面显示“约” */
  approx?: boolean;
}

/** 询问上挂的胜率（Decision.odds，见 engine/odds.ts）：战斗前是这场战斗的胜率，重掷询问是“重掷后”的胜率 */
export interface OddsInfo extends OddsBrief {
  kind: 'fight' | 'reroll';
  vs: string;
  psychic: boolean;
  /** 被当场杀死的概率（已算在 lose 里） */
  death?: number;
  /** 没算进去、可能改变结果的东西 */
  notes?: string[];
  /** 双方不含攻击骰的攻击点数 */
  mine?: number;
  theirs?: number;
  /** 重掷询问：不重掷时的结果分布 */
  now?: Dist3;
}

export type DecisionTag =
  | 'pickChar'
  | 'bonus'
  | 'turnMenu' // 回合开始：掷骰移动 / 施法 / 其他行动
  | 'move' // 选目的地
  | 'reroll' // 是否花命运重掷
  | 'encounter' // 遭遇格子还是角色
  | 'fight' // 战斗前：开打 / 回避 / 施法 / 喝药……
  | 'pvp' // 遭遇角色：攻击 / 能力
  | 'reward' // 战胜角色后的奖励
  | 'take' // 拿取物品
  | 'drop' // 超出上限要丢弃
  | 'buy'
  | 'target' // 选目标（角色 / 格子 / 卡）
  | 'spell' // 反应窗口：是否施放
  | 'yesno'
  | 'choice';

/**
 * 响应类询问的标记：可以不发动的卡牌 / 能力（月之咒、守护之戒、停滞术……），带一个“不发动”的默认项。
 * 只给界面和在线房间看（自动跳过、超时代答），引擎和 AI 不读它，决策序列不受影响。
 */
export interface Respond {
  /** 不发动 / 不用 / 接受结果 对应的选项 v */
  def: Choice;
  /** 来源：卡牌 id（qr_moon_charm）、`char:角色 id`（角色能力）或 `rule:规则名`；按来源设置“总是问 / 从不问” */
  src: string;
  /** 来源显示名（缺省按卡名 / 角色名） */
  name?: string;
  /**
   * 引擎对这次发动的判断（缺省时界面按选项 rate 判断）：
   * 'none' 发动不可能让结果更好（骰子已经最好、怎么重掷都赢不了也打不平）；
   * 'key' 关系到失去生命 / 战斗胜负、且发动有可能改变结果：“有意义时询问”档一定问，“尽量少问”档再看 rate；
   * 'high' 生死关头（要失去最后的生命），界面任何档位、任何来源设置都不自动跳过；
   * 'blind' 选项上的 rate 不是好坏估值（例如移动骰改点数：AI 不用，rate 只是让它别用），界面不能据此判断划不划算
   */
  stakes?: 'none' | 'key' | 'high' | 'blind';
}

/** ask / yesNo 的 extra 里传的响应标记：yesNo 的 def 缺省为 'no' */
export type RespondIn = Omit<Respond, 'def'> & { def?: Choice };

export interface Decision {
  seat: number;
  tag: DecisionTag;
  prompt: string;
  options: Option[];
  /** 正在结算的卡（界面展示） */
  card?: string;
  /** 涉及的格子（界面高亮） */
  spaces?: string[];
  /** 响应类询问（可不发动）：见 Respond。主决策没有这个字段 */
  resp?: Respond;
  /** 战斗胜率（战斗前、重掷攻击骰时）：只给界面看，引擎和 AI 不读它，决策序列不受影响 */
  odds?: OddsInfo;
  /** 在格子上打交道的人物（神秘人、铁匠、商人……）的形象 id：托盘上画出这个人。只给界面看 */
  npc?: string;
}

export interface CardInst {
  uid: number;
  id: string;
  /** 智慧之泉 / 魔法溪流 / 生命之池 剩余的标记；诅咒印记剩余轮数 */
  n?: number;
  /** 诅咒印记施放者 */
  owner?: number;
  /** 食尸鬼复活的敌人 / 吟游诗人魅惑的动物：只对拥有者算随从 */
  raised?: boolean;
  charmed?: boolean;
  /** 附魔兵刃：视为魔法物品，战斗力量再 +1 */
  enchanted?: boolean;
  /** 灯神：寄存在卡上的法术 */
  held?: string[];
  /** 关在地牢牢房里的随从（不能直接拿走） */
  jailed?: boolean;
  /** 一次性助战的随从：死灵法师奴役的灵体（craft）、食人魔酋长收服的怪物（str） */
  bound?: 'str' | 'craft';
  /** 放在暗袋里的物品 */
  pouched?: boolean;
  /** 法术指环里封存的法术：所属指环的 uid */
  ring?: number;
  /** 工匠的自动随从（由物品或构装体改造） */
  auto?: boolean;
  /** 放了斥候隐秘小径标记的牌：其他角色不遭遇它 */
  hiddenBy?: number;
  /** 放在这张牌上的物品（当铺、骗子、通缉榜）；法术石上载着的法术 */
  on?: CardInst[];
  /** 唤法者给的法术：拿到的这一轮（记轮数）不能施放 */
  noCast?: number;
}

export interface Quest {
  /** 任务 id（q_life、q_enemy……，基础版掷骰表也映射到这些 id） */
  id: string;
  /** 接任务后杀死的敌人数 */
  kills?: number;
  /** 接任务后在战斗中夺取过其他角色的生命 */
  lifeTaken?: boolean;
  /** 接任务后杀死的敌人子类型 */
  killed?: string[];
  /** 接任务时的力量 / 智力标记（“获得 1 点”类任务） */
  base?: { str: number; craft: number };
  /** 接任务后拜访过的地方 / 做过的事 */
  visited?: string[];
}

export interface InnerState {
  /** 本格的要求已完成（可以继续前进） */
  done: boolean;
  werewolf?: number;
  pits?: number;
  /** 龙之国度：九头蛇龙的力量（落败后下回合再战同一条） */
  hydra?: number;
}

export interface Player {
  seat: number;
  name: string;
  ai: boolean;
  /** 当前角色；null 表示阵亡等待下回合换新角色 */
  char: string | null;
  /** 出局（不能再换角色） */
  out: boolean;
  space: string;
  /** 游戏中获得的力量 / 智力标记 */
  str: number;
  craft: number;
  lives: number;
  fate: number;
  /** 林地：当前路途牌、拥有的天命牌、角色标记物（生长、传送门、隐秘小径、蜘蛛、图腾之灵） */
  path?: string;
  /** 圣池：任务奖励区（牌 id）；命运弄人期间不能获得、恢复或花费命运 */
  rewards?: string[];
  noFate?: boolean;
  destinies?: string[];
  /** 林地：宿命之途上放着的天命（持有这条路途期间视为拥有） */
  pathDestiny?: string;
  tokens?: Record<string, number>;
  /** 其中的黑暗命运（林地规则；不开林地恒为 0）。有效值取 min(dark, fate)，失去命运时先失去光明命运 */
  dark?: number;
  gold: number;
  objects: CardInst[];
  followers: CardInst[];
  spells: CardInst[];
  trophies: CardInst[];
  align: Alignment;
  /** 本回合是否已改变过阵营（记回合序号） */
  alignTurn: number;
  /** 蟾蜍剩余回合数 */
  toad: number;
  /** 做蟾蜍期间获得的力量 / 智力（恢复后失去） */
  tStr: number;
  tCraft: number;
  /** 需要跳过的回合数 */
  miss: number;
  quest: Quest | null;
  /** 同时持有的其他任务（“术士任务”结局：开局就有 4 个） */
  moreQuests?: Quest[];
  /** 已完成的任务数（“术士任务”结局） */
  questsDone?: number;
  /** 下回合可选的替代移动：酒馆巫师传送 / 船夫摆渡 */
  /** 下回合的替代移动：teleport 传送到本区域任意格（酒馆巫师 / 探路者）；ferry 去神殿 */
  next: 'teleport' | 'ferry' | 'darkness' | 'wharf' | null;
  enslaved: boolean;
  inner: InnerState | null;
  /** 正在回头（内域） */
  back: boolean;
  /** 本回合内临时加成 */
  potion: number;
  mercTurn: number;
  /** 本回合已施放的法术数 / 回合开始时持有数 */
  cast: number;
  castMax: number;
  /** 本回合丢在格子上的卡（同一回合不能捡回） */
  ditched: number[];
  /** 已经用过的角色 */
  used: string[];
  /** 本回合内的临时智力加成（盛怒药剂） */
  boostCraft?: number;
  /** 魔法护壳：直到下回合开始不受法术和魔法物品影响，也不能施法 */
  shell?: boolean;
  /** 剑客：本轮已经因获胜多进行过一回合 */
  swashRound?: number;
  /** 迟缓术：剩余回合（每回合只走 1 格） */
  slow?: number;
  /** 本回合移动骰掷出了 1（死神移动） */
  rolledOne?: boolean;
  /** 下回合可以渡河（船夫事件、水上行走） */
  ferry?: boolean;
}

export interface SpaceState {
  cards: CardInst[];
  gold: number;
}

export interface LogEntry {
  t: string;
  seat?: number;
  /** 仅对该座位可见 */
  to?: number;
  kind?: 'roll' | 'fight' | 'turn' | 'move' | 'card' | 'warn' | 'end' | 'gain' | 'loss';
  dice?: number[];
  card?: string;
  space?: string;
  /** 战斗明细 */
  fight?: FightInfo;
  /** 获得 / 失去的来源卡（正在结算的那张牌；界面悬停看卡） */
  src?: string;
  /** 这条事件里登场的格子人物（带路的蛮族战士、酒馆里的巫师……）的形象 id：界面亮一条带头像的缎带 */
  npc?: string;
}

/** 攻击点数的一项来源（战斗明细） */
export interface FightPart {
  src: string;
  n: number;
  /** 来源卡牌 id（界面悬停看卡） */
  card?: string;
}

export interface FightSideInfo {
  name: string;
  base: number;
  roll: number[];
  total: number;
  /** base 的逐项来源，各项之和等于 base（旧存档没有） */
  parts?: FightPart[];
  /** 攻击骰的减值来源（弄臣、泥沼……）：攻击骰按 max(1, 最大点 − 减值) 计 */
  pen?: FightPart[];
  /** 攻击骰定下之后再加的点数（锈火铳） */
  post?: FightPart[];
  /** 立绘：角色 id 或卡牌 id（界面动画用） */
  char?: string;
  card?: string;
  /** 不是冒险牌的对手的形象 id（见 Foe.art） */
  art?: string;
}

export interface FightInfo {
  psychic: boolean;
  a: FightSideInfo;
  b: FightSideInfo;
  result: 'win' | 'lose' | 'tie';
}

/** 每个座位的对局统计（对局总结用；旧状态没有，读时按缺省处理） */
export interface SeatTally {
  /** 进行过的回合数 */
  turns: number;
  fights: number;
  wins: number;
  losses: number;
  /** 击败生物（敌人）的次数 */
  kills: number;
  /** 战胜其他角色的次数 */
  pvpWins: number;
  deaths: number;
  /** 获得护符的次数 */
  talismans: number;
  maxStr: number;
  maxCraft: number;
  /** 到过的区域（SPACE.region） */
  regions: string[];
  /** 花掉的命运（重掷等） */
  fateSpent: number;
  /** 当前连胜 / 最长连胜 */
  streak: number;
  bestStreak: number;
  /** 只剩 1 条命时赢下的战斗 */
  clutch: number;
  /** 攻击点数最高的一战 */
  best?: { total: number; vs: string; them: number; round: number; result: 'win' | 'lose' | 'tie' };
  /** 以弱胜强：赢下时对手攻击基础值比自己高出最多的一战 */
  upset?: { gap: number; vs: string; round: number; me: number; them: number };
  /** 各场战斗自己一方攻击点数之和（算平均攻击点数；旧状态没有） */
  atk?: number;
  /** 以弱胜强的场数（对手攻击基础值比自己高还赢了；旧状态没有） */
  upsets?: number;
  /** 每次阵亡的死因（日志“阵亡了（…）”括号里的文字，按顺序；旧状态没有） */
  causes?: string[];
  /** 以下只给成就检测用（旧状态没有，读时按 0）：赢下的灵能战斗、施放的法术、失去的生命、身上最多的金币、在商店买下的东西、完成的任务 */
  psyWins?: number;
  casts?: number;
  hurt?: number;
  maxGold?: number;
  bought?: number;
  quests?: number;
}

export interface GameState {
  options: GameOptions;
  rng: number;
  rngCount: number;
  /** 剧本骰子用到了第几颗（只有带剧本的对局才有） */
  scriptDie?: number;
  phase: 'setup' | 'play' | 'over';
  /** 全局回合计数（每个角色的一个回合 +1） */
  turn: number;
  round: number;
  active: number;
  players: Player[];
  spaces: Record<string, SpaceState>;
  adventure: string[];
  advDiscard: string[];
  /** 地下城牌堆（未启用为空） */
  dungeonDeck: string[];
  dungeonDiscard: string[];
  /** 宝藏牌（击败黑暗领主后自选） */
  treasures: string[];
  /** 城市牌堆和商店牌堆（军械库、宠物、魔法商行、药水、马厩、通缉令）：数组末尾是牌堆顶 */
  decks: Record<string, string[]>;
  /** 城市牌堆的弃牌 */
  cityDiscard: string[];
  spellDeck: string[];
  spellDiscard: string[];
  /** 购买牌和护符牌：剩余张数 */
  purchase: Record<string, number>;
  talismans: number;
  /** 下一个卡牌实例 uid */
  uid: number;
  crownReached: boolean;
  /** 剩余的术士任务卡 */
  quests: string[];
  /** 死神棋子所在格（未启用为 null） */
  reaper: string | null;
  /** 本局的结局 id */
  ending: string;
  /** 结局是否已经公开 */
  endingRevealed: boolean;
  /** 扩展包的私有状态 */
  ext: Record<string, unknown>;
  blizzard: { seat: number; left: number } | null;
  destroyMagic: number | null;
  /** 时间扭曲：额外回合数 */
  extraTurns: number;
  /** 当前正在结算的卡（界面展示） */
  focus?: string;
  winner?: number | null;
  /** 共享胜利时的全部胜者（含 winner，按座位顺序）；只有一名胜者时没有这个字段。读的时候用 winnersOf */
  winners?: number[];
  winReason?: string;
  /** 对局统计（按座位；可缺省） */
  tally?: SeatTally[];
  log: LogEntry[];
}

export const ALIGN_ZH: Record<Alignment, string> = { good: '善良', neutral: '中立', evil: '邪恶' };

/** 这局的全部胜者（共享胜利时多名，否则只有 winner；无人获胜为空） */
export function winnersOf(s: { winner?: number | null; winners?: number[] }): number[] {
  if (s.winners?.length) return s.winners;
  return s.winner === null || s.winner === undefined ? [] : [s.winner];
}
