// 内容包注册表：扩展包把卡牌效果、敌人规则、法术、任务、角色钩子登记在这里，
// 引擎结算时先查注册表，没有再走基础版的内置处理。基础版本身不需要注册。
import type { AdvDeck, Game, Gen } from './game';
import type { Alignment, CardInst, Option, Player } from './types';
import type { Foe, FightCtx, FightResult } from './combat';
import type { Dest } from './turn';
import type { EncCtx } from './encounter';

export type EventFx = (g: Game, p: Player, c: CardInst, rest: boolean) => Gen;
export type CardFx = (g: Game, p: Player, c: CardInst) => Gen;

/** 敌人的特殊规则 */
export interface EnemyRule {
  /** 战斗前（可改数值、可回避、可直接结束）。返回 'skip' 表示这场不打（逃跑、付钱等） */
  before?: (g: Game, p: Player, c: CardInst, foe: Foe) => Gen<'skip' | void>;
  /** 动态数值（梦魇：等于对手当前数值） */
  value?: (g: Game, p: Player, psychic: boolean) => number;
  /** 敌人多掷一颗骰取高 */
  extraDie?: boolean;
  /** extraDie 的两颗骰掷出对子时，在战斗结算完之后调用（妖精女巫：变蟾蜍）。result 是最终结果 */
  afterDoubles?: (g: Game, p: Player, c: CardInst, result: FightResult) => Gen;
  /** 玩家多掷一颗骰取低 */
  hinder?: boolean;
  /** 玩家不能掷攻击骰 */
  noRoll?: boolean;
  /** 动态判断玩家能否掷攻击骰（哥布林狙击手） */
  noRollIf?: (g: Game, p: Player) => boolean;
  /** 强制用某项属性作战（东方龙：用较弱的一项） */
  forceStat?: (g: Game, p: Player) => 'str' | 'craft';
  /** 敌人掷两颗骰，掷出对子则角色直接死亡（蛇怪） */
  deadlyDoubles?: boolean;
  /** 角色攻击骰低于某值则自动落败（天嚎怪） */
  autoLoseIf?: (g: Game, p: Player, roll: number) => boolean;
  /** 赢了也可能不算数（活雕像：不用魔法武器打不碎） */
  winCheck?: (g: Game, p: Player, c: CardInst) => boolean;
  /** 只能用魔法武器 */
  magicWeaponsOnly?: boolean;
  /** 不能回避 */
  noEvade?: boolean;
  /** 按遭遇者判断不能回避（天军：邪恶角色；地狱军团：善良角色） */
  noEvadeIf?: (g: Game, p: Player) => boolean;
  /** 与它战斗时不能花费命运重掷（缚魂者） */
  noFate?: boolean;
  /** 击败后掷 1 骰，≤n 则再生，算作平手 */
  regen?: number;
  /** 击杀后 */
  onKill?: (g: Game, p: Player, c: CardInst) => Gen;
  /** 角色战败失去生命后（木乃伊多失去 1 条、魅魔吸技巧） */
  onDefeat?: (g: Game, p: Player, c: CardInst) => Gen;
  /** 战败时不失去生命，改为别的惩罚（老巫婆：变蟾蜍 1 回合）。返回 true 表示已处理 */
  replaceLoss?: (g: Game, p: Player, c: CardInst) => Gen<boolean>;
  /** 敌人攻击骰低于某值时再掷 1 骰加上（怒生系列） */
  bonusDie?: (roll: number) => boolean;
  /** 不能当战利品（击杀后的去向由 onKill 处理） */
  noTrophy?: boolean;
  /** 战斗没赢（输或平手）之后（缠魂：成为随从） */
  afterFight?: (g: Game, p: Player, c: CardInst, result: FightResult) => Gen;
  /** 角色掷完攻击骰之后（先驱者的使者们）：返回敌人攻击点数的加值 */
  afterRoll?: (g: Game, p: Player, dice: number[]) => Gen<number | void>;
  /** 战前掷 2 颗骰：角色用较低的点数作攻击骰，敌人用较高的（雾龙） */
  pairRoll?: boolean;
  /** 角色花命运重掷攻击骰之后（冥界幼龙：掷得更低就被杀死） */
  afterReroll?: (g: Game, p: Player, before: number, after: number) => Gen;
  /** 与它交战时不能使用物品（克雷尔）/ 随从（布卡）/ 法术（波尔杜）/ 武器、盔甲（龙亡灵） */
  noObjects?: boolean;
  noFollowers?: boolean;
  noSpells?: boolean;
  noWeapons?: boolean;
  noArmour?: boolean;
}

/** 法术：在哪些时机出现在菜单里，以及效果 */
export interface SpellDef {
  /** start 回合开始；afterMove 移动后；other 他人回合开始时对其施放；battle 战斗前 */
  when: ('start' | 'afterMove' | 'other' | 'battle')[];
  usable?: (g: Game, p: Player, target?: Player | Foe) => boolean;
  rate?: number;
  /** 代替角色作战（召唤物）：黑暗领主等不允许 */
  proxy?: boolean;
  /** 战斗法术作用于对手（死亡之指、虚弱术……）：对手是法术对其无效的角色（护身符、咒缚护符）时不能用 */
  target?: boolean;
  /** 只能在灵能战斗前施放（碎魂术）；对角色也一样 */
  psychicOnly?: boolean;
  /** 回合开始 / 移动后施放；返回 'land' 表示施法者已移动到新格，'end' 表示回合结束 */
  cast?: (g: Game, p: Player, c: CardInst) => Gen<'land' | 'end' | void>;
  /** 他人回合开始时对 target 施放；返回 true 表示 target 本回合结束 */
  castOn?: (g: Game, p: Player, target: Player, c: CardInst) => Gen<boolean | void>;
  /** 战斗前：返回加成，或直接决定结果 */
  battle?: (g: Game, p: Player, c: CardInst, foe: Foe | Player, ctx: FightCtx) => Gen<{ extra?: number; result?: FightResult; proxy?: number } | void>;
  /**
   * “随时”施放的法术：除了 when 里的菜单，还出现在打断窗口里（战斗前、别人回合开始、即将失去最后 1 条生命……，见 anytime.ts），
   * 用 cast 结算。返回这个时点的估值，null 表示这个时点不提供
   */
  any?: (g: Game, p: Player, a: AnyAt) => number | null;
  /** 回合开始 / 移动后菜单里此刻的估值（缺省用 rate） */
  rateNow?: (g: Game, p: Player) => number;
  /** 他人回合开始时对 target 施放的估值（缺省按 rate 加上 target 领先的程度） */
  rateOn?: (g: Game, p: Player, target: Player) => number;
}

/** 术士任务卡 */
export interface QuestDef {
  /** 现在能否完成（交付类任务由 deliver 执行） */
  check?: (g: Game, p: Player) => boolean;
  deliver?: (g: Game, p: Player) => Gen<boolean>;
  /** 在 AI 选任务时的偏好 */
  rate?: (g: Game, p: Player) => number;
}

/** 角色 / 物品钩子：在固定节点调用 */
export interface Hooks {
  /** 回合开始（移动前、定身窗口之后） */
  turnStart?: (g: Game, p: Player) => Gen;
  /** 回合结束后（死神移动等） */
  turnEnd?: (g: Game, p: Player) => Gen;
  /** 取代正常移动（黑暗大厅）：返回 null 表示不取代；true 落到新格要遭遇；false 不遭遇 */
  moveOverride?: (g: Game, p: Player) => Gen<boolean | null>;
  /** 回合开始菜单里的额外选项 */
  turnMenu?: (g: Game, p: Player) => Option[];
  /** 处理菜单选项：false 不是我的选项；true 处理完回到菜单；'land' 已移动到新格要遭遇；'end' 回合结束 */
  turnAction?: (g: Game, p: Player, v: string) => Gen<boolean | 'land' | 'end'>;
  /** 移动骰掷出后（坐骑、贤者重掷、疾速、飞毯）：返回新的步数，或 'land' 表示已传送 */
  moveRoll?: (g: Game, p: Player, steps: number, first: boolean) => Gen<number | 'land'>;
  /** 遭遇格子之前（卖金像、甩掉弄臣等） */
  spaceVisit?: (g: Game, p: Player, kind: string) => Gen;
  /** 抽牌格要多抽几张（预言、屠魔者） */
  extraDraw?: (g: Game, p: Player) => number;
  /** 抽牌格“可以”多抽几张（高地人在丘陵、克拉文）：在这里询问，返回多抽的张数。base 是此刻要抽的张数 */
  mayDrawMore?: (g: Game, p: Player, base: number) => Gen<number>;
  /** 击杀敌人或战胜角色并让其失去生命后（击杀敌人时 foe 是被杀的生物） */
  afterVictory?: (g: Game, p: Player, loser: Player | null, foe?: Foe) => Gen;
  /** 开局（选角色之前）：洗扩展牌堆、摆放标记 */
  setup?: (g: Game) => Gen;
  /** 新角色登场后（起始物品、起点改选） */
  charStart?: (g: Game, p: Player) => Gen;
  /** 角色阵亡时（还没丢下东西） */
  onDeath?: (g: Game, p: Player) => Gen;
  /** 要失去回合时：返回 true 表示取消（沙漏） */
  skipTurn?: (g: Game, p: Player) => Gen<boolean>;
  /** 战斗前菜单的额外选项；tags 记录本场已经用过的（弓每场一次等）；ctx 是本场战斗的上下文（能否回避等） */
  fightMenu?: (g: Game, p: Player, psychic: boolean, vs: Foe | Player | undefined, tags: string[], ctx?: FightCtx) => Option[];
  /** 处理战斗前菜单选项：null 不是我的选项 */
  fightAction?: (g: Game, p: Player, v: string, psychic: boolean, vs: Foe | Player | undefined, tags: string[]) => Gen<FightMod | null>;
  /** 攻击点数的固定加成 */
  fightBonus?: (g: Game, p: Player, psychic: boolean, vs: Foe | Player | undefined) => number;
  /** 战斗结果出来后（全身板甲：落败可能改为平手；赏金猎人：平手改为获胜） */
  fightResult?: (g: Game, p: Player, result: FightResult, psychic: boolean, vs: Foe | Player | undefined) => Gen<FightResult>;
  /** 战胜角色、领取奖励之前：返回 true 表示不再领取通常的奖励（狱卒） */
  beforeReward?: (g: Game, win: Player, lose: Player, psychic: boolean) => Gen<boolean>;
  /** 遭遇角色时的额外选项 */
  pvpMenu?: (g: Game, a: Player, b: Player) => Option[];
  /** 处理遭遇角色的选项：true 表示已处理（随后回合结束） */
  pvpAction?: (g: Game, a: Player, b: Player, v: string) => Gen<boolean>;
  /** 与另一名角色的遭遇结束后；why 是结束回合的原因（对方回避时为“对方回避”） */
  afterPvp?: (g: Game, a: Player, b: Player, why?: string) => Gen;
  /** 获得物品或随从之前：返回 false 表示没能得到（已经另行处理这张牌） */
  beforeGain?: (g: Game, p: Player, c: CardInst) => Gen<boolean>;
  /** 抽牌格这次要抽几张（城市街道：已有 3 张就不抽）；null 表示按通常规则补足 */
  drawBase?: (g: Game, p: Player, n: number) => number | null;
  /** 格上的敌人要与角色战斗之前：返回 'skip' 表示这个敌人不参战（已另行处理） */
  beforeFight?: (g: Game, p: Player, c: CardInst) => Gen<'skip' | void>;
  /** 抽牌格抽完牌之后（工匠换牌） */
  afterDraw?: (g: Game, p: Player, drawn: CardInst[]) => Gen;
  /** 完成术士任务、领奖之前：返回 true 表示已经发了别的奖励（圣池任务奖励） */
  questReward?: (g: Game, p: Player) => Gen<boolean>;
  /** 施法成功之后（地脉行者放传送门） */
  afterCast?: (g: Game, p: Player, c: CardInst) => Gen;
  /** 本回合只能走 1 格（节日庆典） */
  oneStep?: (g: Game, p: Player) => boolean;
  /** 抽“冒险牌”时改用哪个牌堆（先驱者：改抽先驱者牌）；null 表示不改 */
  drawDeck?: (g: Game, p: Player) => AdvDeck | null;
  /** 停在格子上、遭遇之前（先驱者人偶）：返回 true 表示已处理，不再遭遇格子和角色 */
  landOverride?: (g: Game, p: Player) => Gen<boolean>;
  /** 格上的陌生人 / 随从改当敌人（蔓延的死亡）：返回力量值，null 表示照常 */
  asEnemy?: (g: Game, c: CardInst) => number | null;
  /** 失去生命之后（冥府之钥） */
  afterLoseLife?: (g: Game, p: Player, n: number) => Gen;
  /** 获得 / 恢复生命之后（天界使者、冥府之钥） */
  afterGainLife?: (g: Game, p: Player, n: number, heal: boolean) => void;
  /** 祈祷掷骰之后：返回新的点数和；'skip' 表示放弃结果（天界使者改为恢复命运）。where：礼拜堂 / 墓地 / 神殿 */
  prayRoll?: (g: Game, p: Player, sum: number, where?: string) => Gen<number | 'skip'>;
  /** 即将祈祷（牧师恢复命运、虔敬术）：返回骰子表示直接取这个结果、不再掷骰。rate 估计结果好坏 */
  beforePray?: (g: Game, p: Player, where: string, n: number, rate: (dice: number[]) => number) => Gen<number[] | void>;
  /** 角色即将掷骰（厄运术）：返回点数表示第一颗骰直接取这个点数，且不能重掷 */
  beforeRoll?: (g: Game, p: Player, n: number, why: string, rate?: (dice: number[]) => number) => Gen<number | void>;
  /** 角色掷完骰、决定完重掷之后（月之咒、荒野之赐）：可以改 dice */
  rolled?: (g: Game, p: Player, dice: number[], why: string, rate?: (dice: number[]) => number) => Gen;
  /** 战斗中掷完攻击骰、决定完重掷之后（真理之剑、怒生魔杖、月之咒、荒野之赐）：可以改 roll.mine */
  attackRolled?: (g: Game, p: Player, roll: AttackRoll) => Gen;
  /** 战斗落败或平手之后、结算之前（报复术）：返回 true 表示无视结果重打一次（沿用本场的加成） */
  refight?: (g: Game, p: Player, result: FightResult, psychic: boolean, vs: Foe | Player) => Gen<boolean>;
  /**
   * 即将失去 1 条生命（牧师弃命运、自画像的替身生命、军阀弃征召随从、忠诚维齐尔改失技巧）：返回 true 表示这条生命不失去。
   * opts 是失去生命的场合：战斗落败时带着对手的规则（布卡 / 克雷尔 / 波尔杜禁止用随从 / 物品 / 法术保命）
   */
  saveLife?: (g: Game, p: Player, why: string, opts?: LoseOpts) => Gen<boolean>;
  /** 随从即将被杀死（牧师弃命运、女武神复活）：返回 true 表示随从留下 */
  followerKilled?: (g: Game, p: Player, f: CardInst) => Gen<boolean>;
  /** 随从被弃掉（不是杀死）、即将回到弃牌堆（高贵者拿走）：返回 true 表示已经另有去处，不再弃掉 */
  followerDiscarded?: (g: Game, p: Player, f: CardInst, why: string) => Gen<boolean>;
  /** 牌上可以代替角色支付的命运（亡者之运、幸运石） */
  spareFate?: (g: Game, p: Player) => number;
  /** 从牌上付 1 点命运：返回 true 表示已付 */
  paySpareFate?: (g: Game, p: Player) => boolean;
  /** 能否用战斗 / 灵能战斗攻击这名角色（侠义骑士不打力量比自己低的角色） */
  canAttack?: (g: Game, a: Player, b: Player, psychic: boolean) => boolean;
  /** 掷骰移动时额外可停的格子（寻宝人：途经有物品的格子可以停下） */
  moreDests?: (g: Game, p: Player, steps: number) => Dest[];
  /** 这个法术不能对此目标施放（鞭风者） */
  spellBlocked?: (g: Game, spell: string, target: Foe | Player | CardInst) => boolean;
  /** 代打的随从赢了或打平之后（友善巨人：赢了要抛弃，平手被杀死） */
  proxyResult?: (g: Game, p: Player, card: CardInst, result: FightResult) => Gen;
  /** 内域移动之前（龙之塔）：返回 null 表示照常；true 落到新格要遭遇；false 不遭遇 */
  innerMove?: (g: Game, p: Player) => Gen<boolean | null>;
  /** 击杀的敌人另有去处（驭龙者俘获龙）：返回 true 表示已处理 */
  takeKill?: (g: Game, p: Player, c: CardInst) => boolean;
  /** 掷骰移动的目的地能否选择（龙鳞挡住哨兵 / 威能之门） */
  moveFilter?: (g: Game, p: Player, d: { space: string; via?: string; portal?: boolean }) => boolean;
  /** 击杀的敌人不能留作战利品（怨毒的鬼魂） */
  noTrophy?: (g: Game, p: Player, c: CardInst) => boolean;
  /** 战斗中掷完攻击骰（鲜血连枷：改掷 2 颗相加，对子自动落败）：返回 true 表示自动落败 */
  attackDice?: (g: Game, p: Player, dice: number[], psychic: boolean, vs?: Foe | Player) => boolean;
  /** 获得 / 恢复命运之后（天选者） */
  afterGainFate?: (g: Game, p: Player, n: number) => void;
  /** 角色不能获得或恢复命运（血月黑猫）：返回 true 时 gainFate / replenishFate 不生效 */
  blockFate?: (g: Game, p: Player) => boolean;
  /** 经 gainGold 获得金币之后（富有者） */
  afterGainGold?: (g: Game, p: Player, n: number) => void;
  /** 抛弃物品或随从之后（高贵者） */
  afterDitch?: (g: Game, p: Player, c: CardInst) => void;
  /** 经 give 获得物品或随从之后（离间者） */
  afterGain?: (g: Game, p: Player, c: CardInst) => Gen;
  /**
   * 有人花命运重掷骰子、命运已经付掉之后（受诅者、断线术）：返回 true 表示这次重掷被取消。
   * spender 花命运的人；owner 骰子的主人（敌人的骰子为 null）
   */
  fateReroll?: (g: Game, spender: Player, side: 'light' | 'dark', owner: Player | null) => Gen<boolean>;
  /** 花命运重掷出新点数之后（小精灵伙伴）：返回最终点数。rate 估计点数对 owner 的好坏 */
  afterReroll?: (g: Game, spender: Player, side: 'light' | 'dark', owner: Player | null, die: number, rate?: (d: number) => number) => Gen<number>;
  /**
   * 角色掷完骰（含重掷）、结算之前可以改点数（蛛后的爬蛛、神灯、弯刀）：直接改 dice。rate 估计结果对掷骰者的好坏；
   * fight 只在战斗的攻击骰上给出（此时 why 为“攻击骰”，rate 是胜 1 / 平 0 / 负 -1）
   */
  adjustRoll?: (g: Game, p: Player, dice: number[], why: string, rate?: (dice: number[]) => number, fight?: { psychic: boolean; vs?: Foe | Player }) => Gen;
  /** 与生物战斗时，敌人的攻击骰掷出后（玛布的护身符）：返回新的攻击骰点数，null 表示不变 */
  foeRoll?: (g: Game, p: Player, foe: Foe, roll: number, mine: number, foeBase: number) => Gen<number | null>;
  /** 一场战斗分出结果之后（厄运者、勇者）：dice 是 p 本人的攻击骰（代打时为空） */
  fightOver?: (g: Game, p: Player, result: FightResult, psychic: boolean, dice: number[]) => Gen;
  /** 法术施放后、反制窗口之前（虚无者）：返回 true 表示法术被抵消 */
  counter?: (g: Game, caster: Player, what: string, target?: Player) => Gen<boolean>;
  /** 失去生命时能否用这件盔甲掷骰抵挡（黑龙：只能用魔法盔甲） */
  armourOk?: (g: Game, p: Player, c: CardInst) => boolean;
  /** 抽完法术之后、检查法术上限之前（翠绿女巫：多抽 1 张再弃 1 张；烈焰诅咒焚毁抽到的法术）；n 是这次要求抽的张数，got 是实际抽到的 */
  afterGainSpell?: (g: Game, p: Player, n: number, got: CardInst[]) => Gen;
  /** 掷骰移动、选落点之前（黑暗束缚：由施法者决定方向和落点）。reach(k, dir) 列出沿 dir 方向走 k 格能到的格子。
   *  返回选定的目的地；null 表示照常由角色自己选 */
  moveChoice?: (g: Game, p: Player, steps: number, reach: (k: number, dir: 1 | -1) => Dest[]) => Gen<Dest | null>;
  /** 角色完成移动、移动后法术之后、遭遇之前（地貌转移：别人可以对他施放） */
  afterMove?: (g: Game, p: Player) => Gen;
  /** 遭遇外域 / 中域等格子时代替格子文字（旧世界的碎片、游牧民当抽牌格）：返回 true 表示已处理 */
  spaceOverride?: (g: Game, p: Player) => Gen<boolean>;
  /** 代替角色作战的随从（忠犬、佣兵剑客……）的额外数值（勇武战旗：战斗 +3） */
  proxyBonus?: (g: Game, p: Player, f: CardInst, psychic: boolean) => number;
  /** 与生物战斗、准备完毕之后：返回生物攻击骰的固定点数（野性饥渴：自动视为 6） */
  fixCreatureRoll?: (g: Game, p: Player, foe: Foe) => Gen<number | void>;
  /** 双方攻击点数算出之后：返回 true 迫使生物重掷攻击骰（法老之冠） */
  creatureReroll?: (g: Game, p: Player, foe: Foe, me: number, them: number, roll: number) => Gen<boolean>;
  /** 被格上的敌人击败之后：返回 true 表示立即再战一次（持火炬者） */
  fightAgain?: (g: Game, p: Player, cards: CardInst[]) => Gen<boolean>;
  /** 卡牌被弃掉时（鬼木魔杖：灵体进弃牌堆） */
  onDiscard?: (g: Game, c: CardInst) => void;
  /** 牌要被弃掉时改去别处（唯一护符：改为抛弃）。返回 true 表示已处理，不再进弃牌堆 */
  redirectDiscard?: (g: Game, c: CardInst) => boolean;
  /** 护符牌堆空了还要拿护符时（唯一护符：从别人手里或格子上拿走）；undefined 表示不归我管 */
  seizeTalisman?: (g: Game, taker: Player) => CardInst | null | undefined;
  /** 护符牌堆空了时还能不能拿到护符（同上，只判断不拿） */
  talismanReachable?: (g: Game, taker: Player) => boolean;
  /** 抽牌格从牌堆抽牌之前：返回先拿到的牌，计入要抽的张数（盗墓贼抽弃牌堆顶） */
  beforeDraw?: (g: Game, p: Player, k: number) => Gen<CardInst[]>;
  /** 经由桥、木筏或渡船渡过风暴河时（缠身骚灵） */
  crossRiver?: (g: Game, p: Player) => void;
  /** 即将经由桥、木筏或渡船渡过风暴河之前（温蒂妮：可以抛出 EndTurn 拦下他） */
  beforeCross?: (g: Game, p: Player) => Gen;
  /** 攻击骰定下来（含命运重掷）之后（锈火铳）：返回攻击点数的加值；mine / theirs 是此刻双方的攻击点数 */
  afterAttackRoll?: (g: Game, p: Player, mine: number, theirs: number, psychic: boolean, vs: Foe | Player) => Gen<number>;
  /** 被另一名角色遭遇（攻击或使用偷窃、蛊惑等能力）时可以回避的额外选项（伪装术） */
  evadeMenu?: (g: Game, b: Player, a: Player) => Option[];
  /** 处理回避选项：true 回避成功，false 没能回避，null 不是我的选项 */
  evadeAction?: (g: Game, b: Player, a: Player, v: string) => Gen<boolean | null>;
  /** 遭遇另一名角色、选择行动之前（恐惧号角） */
  beforePvp?: (g: Game, a: Player, b: Player) => Gen;
  /** 两名角色交战、准备之前（尖刺盾） */
  beforeBattle?: (g: Game, a: Player, b: Player, psychic: boolean) => Gen;
  /** 花命运重掷了一颗骰（扫把星）：before / after 是重掷前后的点数 */
  fateRerolled?: (g: Game, p: Player, before: number, after: number) => Gen;
  /** 此刻这名角色能否恢复或获得生命（冥河护符） */
  noHealing?: (g: Game, p: Player) => boolean;
  /** 获得技巧之后（奥术后裔） */
  afterGainCraft?: (g: Game, p: Player, n: number) => Gen;
  /** 获得力量之后（丽安南）。gainStr 是同步的，这里不能提问 */
  afterGainStr?: (g: Game, p: Player, n: number) => void;
  /** 按遭遇编号结算格上的牌之前：返回 true 表示已经另行结算完（飞贼按任意顺序） */
  beforeResolve?: (g: Game, p: Player, ctx: EncCtx) => Gen<boolean>;
  /** 即将失去 n 条生命（死亡契约、守护护符、医疗包）：返回实际还要失去几条。opts 同 saveLife */
  beforeLoseLife?: (g: Game, p: Player, n: number, why: string, opts?: LoseOpts) => Gen<number>;
  /** 另一名角色要从 victim 那里拿走一件物品或随从（守财奴之握）：返回 true 表示被抵消 */
  beforeTake?: (g: Game, taker: Player, victim: Player, c: CardInst) => Gen<boolean>;
  /** 即将抽冒险类牌：抽牌格，或经 g.drawCard 的卡牌效果抽牌（回收） */
  preDraw?: (g: Game, p: Player, deck: AdvDeck) => Gen;
  /** 卡牌效果经 g.drawCard 抽到一张牌之后（烈焰诅咒：焚毁）：返回 true 表示这张牌已经没了 */
  drewCard?: (g: Game, p: Player, c: CardInst) => boolean;
  /** 渡过风暴河之后（咸水镇潜水者） */
  afterCross?: (g: Game, p: Player) => Gen;
  /** 尝试打开威能之门时多掷几颗骰（谴责护符） */
  portalDice?: (g: Game, p: Player) => number;
  /** 这次掷骰移动可以走 1 到点数之间任意格（车夫） */
  moveUpTo?: (g: Game, p: Player) => boolean;
  /** 格上的敌人被击杀、领完战利品之后（喀新风弯刀、苦行僧的战后移动）：可以抛出 Moved */
  afterKill?: (g: Game, p: Player, killed: CardInst[], psychic: boolean) => Gen;
  /** 拿取阶段的额外选项（军阀征召随从）；items 是格上全部可拿的物品 / 随从（不按能否拥有过滤） */
  pickupMenu?: (g: Game, p: Player, items: CardInst[]) => Option[];
  /** 处理拿取阶段的额外选项：true 表示已处理 */
  pickupAction?: (g: Game, p: Player, v: string) => Gen<boolean>;
  /** 此刻能否施法（伊夫利特女术士：没有别的法术可焚毁就不能施法）；false 表示不能 */
  mayCast?: (g: Game, p: Player) => boolean;
  /** 施放法术之前、离手之前（伊夫利特女术士：先焚毁另一个法术和法术牌堆顶） */
  beforeCast?: (g: Game, p: Player, c: CardInst) => Gen;
  /** 别人对某角色施放法术、生效之前（镇尼血裔约束法术）：返回 true 表示法术不生效 */
  spellTargeted?: (g: Game, caster: Player, target: Player, id?: string) => Gen<boolean>;
  /** 反制窗口里可以用来抵消法术的扩展法术（焚咒术） */
  counterSpell?: (g: Game, q: Player) => CardInst | undefined;
  /** 用扩展法术抵消了别人的法术之后（焚咒术：焚毁被抵消的法术） */
  afterCounter?: (g: Game, caster: Player, by: CardInst, id?: string) => Gen;
  /** 遭遇地点牌之前：返回 true 表示忽略这张地点牌（游牧民） */
  beforePlace?: (g: Game, p: Player, c: CardInst) => Gen<boolean>;
  /** 遭遇完格上的牌之后（事件、陌生人、地点、一场战斗的敌人、拿起的物品 / 随从；奇迹之地）。marks 是遭遇前各张牌所属弃牌堆的长度 */
  afterEncounter?: (g: Game, p: Player, cards: CardInst[], marks: number[]) => Gen;
  /** 拜访陌生人或地点牌、结算之前（万圣夜：获得 2 金币） */
  visitCard?: (g: Game, p: Player, c: CardInst, kind: 'stranger' | 'place') => Gen;
  /** 掷骰移动时进入就必须停下的格子（蛛网、织网蛛、圣池的哨兵、惊魂夜、火墙） */
  mustStop?: (g: Game, p: Player) => Iterable<string>;
  /** 他不能回避这名生物（龙：屠龙勇士是随从时不能回避龙） */
  noEvade?: (g: Game, p: Player, foe: Foe) => boolean;
  /** 沙漠格不会让他失去生命（水壶之外的扩展物品：圣水） */
  desertSafe?: (g: Game, p: Player) => boolean;
  /** 与格上的一组敌人交战之前（圣水：弃掉即将灵能战斗的敌人）：返回不再参战的牌（已另行处理） */
  beforeEngage?: (g: Game, p: Player, fighters: CardInst[], psychic: boolean) => Gen<CardInst[] | void>;
  /** 必须收下的随从（老妖婆、骚灵等遭遇编号 1 的随从）收下之前：返回 true 表示已另行处理（军阀征召） */
  forcedFollower?: (g: Game, p: Player, c: CardInst) => Gen<boolean>;
  /** by 弃掉冒险牌时，牌要放到弃牌堆底（盗墓贼） */
  discardBottom?: (g: Game, c: CardInst, by: Player) => boolean;
  /** 牌上载着、视为由他施放的法术（法术石、远古之名）：和手里的法术一样按各自的时机施放 */
  heldSpells?: (g: Game, p: Player) => CardInst[];
  /** 施放了牌上载着的法术：从牌上拿掉（拿完了法术石碎裂、远古之名弃掉）。返回 true 表示是我的 */
  useHeldSpell?: (g: Game, p: Player, c: CardInst) => boolean;
  /**
   * “随时”类效果在打断窗口里的选项（见 anytime.ts）：自己回合开始、移动后、战斗前、别人回合开始、
   * 即将失去最后 1 条生命、即将被火伤到……选项的 v 用 `any:` 开头
   */
  anyTime?: (g: Game, p: Player, a: AnyAt) => Option[];
  /** 处理打断窗口里的选项：true 表示是我的选项、已处理 */
  anyTimeAction?: (g: Game, p: Player, v: string, a: AnyAt) => Gen<boolean>;
}

/**
 * 打断窗口的时点。start / afterMove / battle 是自己的菜单（回合菜单、移动后菜单、战斗前菜单），
 * other 是别人回合开始时，lethal 是自己即将失去最后 1 条生命时，fire 是自己的牌即将被焚毁 / 即将因火域标记失去生命时，
 * endTurn 是自己的回合结束时
 */
export type AnyAt =
  | { at: 'start' | 'afterMove' | 'endTurn' }
  | { at: 'lethal'; rule?: EnemyRule }
  | { at: 'battle'; psychic: boolean; vs?: Foe | Player }
  | { at: 'other'; active: Player }
  | { at: 'fire'; what: 'object' | 'other' | 'life' };

/** 失去生命的场合（loseLife 的选项，也传给 saveLife / beforeLoseLife） */
export interface LoseOpts {
  /** 战斗失败失去的 1 点生命，可以用护甲抵消 */
  armour?: boolean;
  fight?: boolean;
  psychic?: boolean;
  /** 交战对手的特殊规则：禁止使用的物品 / 随从 / 法术 / 盔甲（布卡、克雷尔、波尔杜、龙亡灵、黑龙） */
  rule?: EnemyRule;
  /** 这次失去生命所属的效果已经问过生魂替身了（同一效果只问一次） */
  fetchAsked?: boolean;
}

/** 战斗中双方的攻击骰（attackRolled 钩子用） */
export interface AttackRoll {
  /** 自己的攻击骰（可以改） */
  mine: number[];
  /** 对手的攻击骰（没有掷骰为空） */
  theirs: number[];
  psychic: boolean;
  vs: Foe | Player;
  /** 按当前骰子算出的 [自己, 对手] 攻击点数 */
  score: () => [number, number];
}

/** 扩展的战斗前行动的效果 */
export interface FightMod {
  extra?: number;
  result?: FightResult;
  /** 代打者的数值 */
  proxy?: number;
  /** 代打者（输了就死） */
  proxyCard?: CardInst;
  evade?: boolean;
  /** 攻击骰直接取这个点数（木桩） */
  fixedRoll?: number;
}

/** 结局（谕令王冠上发生什么、怎样获胜）。基础版的谕令术是 'command'。 */
export interface EndingDef {
  id: string;
  name: string;
  /** 结局说明（明置时开局就给所有人看） */
  text: string;
  pack: string;
  /** 独自在王冠上的回合：返回 true 表示已处理（不再施放谕令术） */
  crownTurn?: (g: Game, p: Player) => Gen<boolean>;
  /** 有角色抵达谕令王冠时 */
  crownArrive?: (g: Game, p: Player) => Gen;
  /** 每回合结束后检查是否有人获胜（抛出 GameOver） */
  check?: (g: Game) => void;
  /** 有人到过王冠后，阵亡是否直接出局（缺省 true） */
  deathIsFinal?: boolean;
  /** 每个角色回合开始时（王冠与权杖：自动谕令术；冰雪女王：王冠空了就回满） */
  turnStart?: (g: Game, active: Player) => Gen;
  /** 此刻是否禁止治疗和获得生命 */
  noHealing?: (g: Game) => boolean;
  /** 开局准备（术士任务：每人发 4 张任务） */
  setup?: (g: Game) => Gen;
  /** 暗置时不能用（只能明置） */
  revealedOnly?: boolean;
  /** 此刻登上王冠能否获胜（不能时 AI 不急着去，已在王冠上的也可以退回去） */
  crownReady?: (g: Game, p: Player) => boolean;
  /** crownReady 只是实力门槛（龙王：属性不够也能上去碰运气，输了不额外亏）：赶时间（末日将近）时 AI 不再等它 */
  crownSoft?: boolean;
  /** 能用哪些角色（持光者：只能用善良角色） */
  charFilter?: (id: string) => boolean;
  /** 角色之间不能互相攻击（持光者） */
  noPvp?: boolean;
  /** 只能暗置 */
  hiddenOnly?: boolean;
  /** 需要同时启用的扩展 */
  requires?: string[];
  /** 王冠上有多名角色时也走 crownTurn（盗贼公会：王冠上的角色不互相遭遇） */
  crownShared?: boolean;
  /** 角色要改变阵营时：返回 true 表示阵营不变（持光者：改为失去生命） */
  onAlign?: (g: Game, p: Player, a: Alignment) => boolean;
  /** 命运已满时“恢复命运”改为获得 1 点（英雄崛起） */
  fateOverflow?: boolean;
  /** AI 用：此刻该往哪一格去（诅咒教团：去拦邪教徒）；null 表示没有特别的目标 */
  aiGoal?: (g: Game, p: Player) => string | null;
  /** AI 用：某一格因为结局额外的吸引力（诅咒教团：有邪教徒的格子） */
  aiSpace?: (g: Game, p: Player, space: string) => number;
  /** AI 用：结局自带倒计时、该赶时间了（持光者：限时合作，一直为真），不再回血、等属性，直奔王冠 */
  aiHurry?: (g: Game) => boolean;
}

export const REG = {
  /** 结局插件 */
  ending: {} as Record<string, EndingDef>,
  event: {} as Record<string, EventFx>,
  stranger: {} as Record<string, CardFx>,
  place: {} as Record<string, CardFx>,
  /** 扩展版图的格子效果（按格子种类） */
  space: {} as Record<string, (g: Game, p: Player, kind: string) => Gen>,
  /** 物品 / 随从被拿起或获得时 */
  onGain: {} as Record<string, CardFx>,
  /** 抽到时就要放到别处的牌：返回 true 表示已离开当前格 */
  onDraw: {} as Record<string, (g: Game, p: Player, c: CardInst) => Gen<boolean>>,
  enemy: {} as Record<string, EnemyRule>,
  spell: {} as Record<string, SpellDef>,
  quest: {} as Record<string, QuestDef>,
  hooks: [] as Hooks[],
};

export function register(part: Partial<Omit<typeof REG, 'hooks'>> & { hooks?: Hooks[] }) {
  for (const [k, v] of Object.entries(part)) {
    if (k === 'hooks') REG.hooks.push(...(v as Hooks[]));
    else Object.assign((REG as unknown as Record<string, object>)[k], v);
  }
}
