// 静态数据类型。所有内容都按内容包（pack）组织，基础游戏是 'base'。

export type Alignment = 'good' | 'neutral' | 'evil';
export type RegionId = 'outer' | 'middle' | 'inner' | 'crown' | 'dungeon' | 'city' | 'highland' | 'woodland'
  // 深渊国度：鼠后巢穴、亡灵领主领域（各算一个独立区域）
  | 'rat_lair' | 'wraith_domain';

/** 冒险牌、法术牌、购买牌、护符牌、术士任务牌所属的牌堆 */
export type DeckId = 'adventure' | 'spell' | 'purchase' | 'talisman' | 'quest' | 'dungeon' | 'treasure' | 'ending'
  // 城市：城市牌堆和各个商店牌堆（商店牌弃置时回到对应牌堆底）
  | 'city' | 'armoury' | 'pet' | 'emporium' | 'potion' | 'stables' | 'wanted' | 'alignment'
  // 高地：高地牌堆、鹰王的圣物牌堆
  | 'highland' | 'relic'
  // 圣池：任务奖励；血月：时间牌、狼化牌；火焰之地：地形牌；先驱者：先驱者牌、预兆牌
  | 'reward' | 'time' | 'lycanthrope' | 'terrain' | 'harbinger' | 'omen'
  // 林地：林地牌堆、路途牌堆、天命牌堆
  | 'woodland' | 'path' | 'destiny'
  // 龙：三位龙主各自的龙牌堆（瓦斯拉克斯 / 卡多鲁斯 / 格里利普斯），以及三张龙主卡（不洗、不抽）
  | 'varthrax' | 'cadorus' | 'grilipus' | 'draconic'
  // 冥界：冥界牌堆（只配合冥界的三张替代结局使用）；深渊国度：桥牌堆、隧道牌堆
  | 'nether' | 'bridge' | 'tunnel'
  // 大灾变：遗物牌堆（开局面朝下放在版图遗物符号上）、居民牌堆
  | 'remnant' | 'denizen';

export type CardType = 'event' | 'enemy' | 'stranger' | 'object' | 'magic' | 'follower' | 'place' | 'spell'
  // 大灾变：居民（Denizen，不是冒险牌，只能被版图格子 / 卡牌指示拜访）
  | 'denizen';

/** 敌人子类型；物品关键字（weapon / armour） */
export type CardSub = 'animal' | 'dragon' | 'monster' | 'spirit' | 'cultist' | 'construct' | 'elemental' | 'law' | 'weapon' | 'armour'
  // 林地：妖精（Fae）、诺伦（Norn）
  | 'fae' | 'norn'
  // 先驱者 / 大灾变 / 深渊国度：恶魔（Demon）、亡灵（Undead）；大灾变：亡命徒（Outlaw）
  | 'demon' | 'undead' | 'outlaw';

/** 物品 / 随从提供的固定加成（引擎据此统一计算属性，不用逐张写代码） */
export interface CardMods {
  /** 常驻力量 / 技巧 */
  str?: number;
  craft?: number;
  /** 只在战斗中加的力量（武器、雇佣兵类随从之外的常驻加成） */
  battle?: number;
  /** 只在灵能战斗中加的技巧 */
  psychic?: number;
  /** 对灵体的灵能战斗额外加成 */
  vsSpirit?: number;
  /** 对龙的战斗额外加成 */
  vsDragon?: number;
  /** 额外携带上限 */
  capacity?: number;
  /** 不能持有的阵营 */
  forbid?: 'good' | 'evil';
}

export interface CardDef {
  /** 唯一 id，小写下划线，如 'wild_boar' */
  id: string;
  pack: string;
  deck: DeckId;
  type: CardType;
  sub?: CardSub;
  name: string; // 中文名
  en: string; // 英文原名
  /** 遭遇编号（法术牌没有） */
  enc?: number;
  /** 该牌堆内的张数 */
  copies: number;
  /** 敌人力量 / 技巧 */
  str?: number;
  craft?: number;
  /** 中文卡面文字（忠实翻译原文） */
  text: string;
  /** 法术施放时机（中文短语，如“回合开始、移动前”） */
  when?: string;
  /** 物品 / 随从的固定加成 */
  mods?: CardMods;
  /** 可选力量或技巧作战的敌人（刻耳柏洛斯、深渊领主）：str 与 craft 都有值 */
  either?: boolean;
  /** 需要某块扩展版图才能用（地牢图标 / 高地限定图标）：没有启用该版图时抽到要弃掉重抽 */
  needsBoard?: 'dungeon' | 'highland' | 'woodland';
  /** 商店牌的价格（金币） */
  price?: number;
}

export interface CharacterDef {
  id: string;
  pack: string;
  name: string;
  en: string;
  str: number;
  craft: number;
  life: number;
  fate: number;
  align: Alignment;
  /** 起始格 id */
  start: string;
  spells: number;
  /** 起始金币（缺省 1） */
  gold?: number;
  /** 开局从购买牌堆拿的物品（购买牌 id，如 'p_sword'） */
  items?: string[];
  /** 能力条目（中文，每条一句） */
  abilities: string[];
}

export interface SpaceDef {
  id: string; // 'o0'..'o23'、'm0'..'m15'、'i0'..'i7'、'crown'
  pack: string;
  region: RegionId;
  /** 格子种类，同类格子共用效果，如 'fields' */
  kind: string;
  name: string;
  en: string;
  /** 抽牌格：补足到几张 */
  draw?: number;
  /** 中文格子文字 */
  text: string;
  /** 版图坐标（7×7 网格的列、行，0 起），用于在扫描图上定位 */
  gx: number;
  gy: number;
}
