// 成就定义：客户端（检测、展示）和服务端（校验、存储）共用。
// 两种成就：
//   一次性：客户端在局内检测到就上报解锁；
//   累计类：带 counter + goal，客户端上报计数，进度够了两边各自判定解锁（服务端以自己算的为准）。
import { CHARACTERS } from '../data/chars';

export type AchCategory = 'intro' | 'combat' | 'skill' | 'character' | 'expansion' | 'collect' | 'fun' | 'long';
export type Rarity = 'bronze' | 'silver' | 'gold';

export const CATEGORY_ZH: Record<AchCategory, string> = {
  intro: '入门', combat: '战斗', skill: '技巧', character: '角色', expansion: '扩展', collect: '收集', fun: '趣味', long: '长期',
};

export const RARITY: Record<Rarity, { name: string; points: number }> = {
  bronze: { name: '铜', points: 10 },
  silver: { name: '银', points: 25 },
  gold: { name: '金', points: 50 },
};

/**
 * 累计计数器。进度 = 这个计数器下所有“事件”的数值之和；同一事件重复上报取较大值，所以上报是幂等的。
 *   games / wins：事件 = 一局（每局最多 1）
 *   kills：事件 = 一局里的一个座位（数值是这局击败的敌人数，随对局变大）
 *   chars / chars_base / endings：事件 = 角色 id / 结局 id（每个最多 1，等于“集齐了几个”）
 *   wonchars / wonchars_base：事件 = 赢过的角色 id（每个最多 1，集章）
 *   casts / psywins / pvp / quests / talismans：事件 = 一局里的一个座位（数值是这局的次数，随对局变大，同 kills）
 */
export const COUNTERS = {
  games: '打完的局数',
  wins: '赢下的局数',
  kills: '击败的敌人',
  chars: '玩过的角色',
  chars_base: '玩过的基础版角色',
  endings: '赢过的结局',
  wonchars: '赢过的角色',
  wonchars_base: '赢过的基础版角色',
  casts: '施放的法术',
  psywins: '赢下的灵能战斗',
  pvp: '击败其他角色',
  quests: '完成的术士任务',
  talismans: '拿到的护符',
} as const;
/** 按局累计的计数器（事件 = 一局里的一个座位）和单局数值上限：再离谱的一局也到不了 */
export const PER_GAME_MAX: Partial<Record<CounterKey, number>> = { kills: 500, casts: 300, psywins: 300, pvp: 200, quests: 40, talismans: 40 };
export type CounterKey = keyof typeof COUNTERS;
/**
 * 按角色的胜场：charwin:<角色 id>，事件 = 一局（每局最多 1）。不对应成就，只给角色替换立绘这类奖励算解锁（shared/rewards.ts）。
 */
export type CharWinKey = `charwin:${string}`;
export type ProgressKey = CounterKey | CharWinKey;
export const charWinKey = (char: string): CharWinKey => `charwin:${char}`;

export interface AchievementDef {
  id: string;
  name: string;
  desc: string;
  /** emoji 图标 */
  icon: string;
  rarity: Rarity;
  cat: AchCategory;
  /** 隐藏成就：解锁前名字和说明都显示“???” */
  hidden?: boolean;
  /** 累计类：计数器和目标 */
  counter?: CounterKey;
  goal?: number;
  /** 解锁后送的外观奖励（奖励 id，定义见 shared/rewards.ts） */
  reward?: string[];
}

/** 扩展结局成就：扩展包 → 它的结局 id（dragon_overlay 是龙扩展完整覆盖板的“击败龙王”） */
export const PACK_ENDINGS: Record<string, { name: string; endings: string[] }> = {
  dungeon: { name: '地下城', endings: ['winner_takes_all'] },
  frostmarch: { name: '冰霜之地', endings: ['end_crown_and_sceptre', 'end_ice_queen', 'end_warlock_quests'] },
  city: { name: '城市', endings: ['end_assassins_guild', 'end_merchants_guild', 'end_thieves_guild'] },
  highland: { name: '高地', endings: ['end_eagle_king', 'end_hand_of_doom', 'end_battle_royale'] },
  woodland: { name: '林地', endings: ['end_wanderlust', 'end_war_of_seasons', 'end_judged_by_fate'] },
  sacred_pool: { name: '圣池', endings: ['end_demon_lord', 'end_judgement_day', 'end_sacred_pool'] },
  blood_moon: { name: '血月', endings: ['end_blood_moon_werewolf', 'end_horrible_black_void', 'end_lightbearers'] },
  firelands: { name: '火焰之地', endings: ['end_spreading_flames', 'end_a_hero_rises', 'end_crown_of_flame'] },
  harbinger: { name: '先驱者', endings: ['end_armageddon_crown', 'end_of_days'] },
  dragon: { name: '龙', endings: ['end_dragon_king', 'end_domain_of_dragons', 'end_dragon_slayers', 'dragon_overlay'] },
  nether_realm: { name: '冥界', endings: ['end_pandoras_box', 'end_the_gauntlet', 'end_the_hunt'] },
  cataclysm: { name: '大灾变', endings: ['end_eternal_crown', 'end_cult_of_the_damned', 'end_lands_of_wonder', 'end_one_talisman'] },
};

/** 计数器 endings 认可的结局 id（标准的谕令术、促销结局也算） */
export const ALL_ENDINGS = new Set<string>(['command', 'end_crown_of_command', 'end_danse_macabre', ...Object.values(PACK_ENDINGS).flatMap((x) => x.endings)]);

const BASE_CHAR_IDS = new Set(CHARACTERS.filter((c) => c.pack === 'base').map((c) => c.id));
const ALL_CHAR_IDS = new Set(CHARACTERS.map((c) => c.id));
export const isBaseChar = (id: string) => BASE_CHAR_IDS.has(id);
/** 基础版角色（集章用，按图鉴顺序） */
export const BASE_CHARS = [...BASE_CHAR_IDS];

const once = (cat: AchCategory, id: string, name: string, desc: string, icon: string, rarity: Rarity, hidden = false): AchievementDef =>
  ({ id, name, desc, icon, rarity, cat, ...(hidden ? { hidden } : {}) });
const count = (cat: AchCategory, id: string, name: string, desc: string, icon: string, rarity: Rarity, counter: CounterKey, goal: number): AchievementDef =>
  ({ id, name, desc, icon, rarity, cat, counter, goal });

/**
 * 成就直接送的外观奖励（只改外观，不影响规则）。挑和成就意思对得上的：屠龙王送龙鳞骰子和“屠龙者”，变蟾蜍还赢了送“蟾蜍之王”……
 * 累计成就点数到一定档位另有奖励，见 shared/rewards.ts 的 POINT_TIERS。
 */
const ACH_REWARDS: Record<string, string[]> = {
  first_game: ['title:adventurer'],
  first_crown: ['back:royal'],
  first_win: ['back:gilded'],
  dragon_king: ['dice:dragon', 'title:dragonslayer'],
  upset_5: ['title:giant_slayer'],
  streak_5: ['hit:gold'],
  streak_10: ['title:unstoppable'],
  clutch: ['avframe:flame'],
  pvp_win: ['hit:blood'],
  win_good: ['kill:soul'],
  win_neutral: ['name:frost'],
  win_evil: ['back:bloodmoon'],
  chars_10: ['back:celestial'],
  chars_all: ['title:thousand_faces'],
  end_blood_moon: ['dice:bloodmoon'],
  end_frostmarch: ['dice:frost', 'kill:ice'],
  end_firelands: ['finale:fire'],
  end_woodland: ['board:autumn'],
  end_dragon: ['base:dragon', 'back:dragon'],
  end_nether_realm: ['base:nether', 'back:nether'],
  endings_5: ['title:chronicler'],
  talisman_3: ['title:collector'],
  craft_12: ['frame:runic'],
  toad_win: ['title:toad_king'],
  reaper_3: ['title:undying'],
  die_3: ['dice:bone', 'name:blood'],
  regions_5: ['title:wanderer', 'board:warm'],
  games_10: ['avframe:laurel'],
  games_50: ['avframe:celestial'],
  wins_10: ['frame:crown'],
  kills_25: ['kill:ash'],
  kills_100: ['title:veteran'],
  // ---------- 第二批 ----------
  first_spell: ['name:violet'],
  first_buy: ['base:bronze'],
  first_quest: ['dice:rune'],
  pvp_3: ['title:duelist'],
  big_hit_20: ['kill:thunder'],
  psy_win_5: ['dice:amethyst'],
  no_hurt_crown: ['title:flawless', 'aura:gold', 'back:sun'],
  quick_crown: ['title:swift', 'hit:thunder'],
  psy_only_win: ['title:mindlord', 'finale:aurora'],
  fate_free_win: ['title:fatebreaker', 'finale:petals'],
  casts_10: ['hit:frost'],
  fate_10: ['dice:starlight'],
  spells_4: ['land:frost'],
  str_craft_10: ['frame:verdant'],
  shop_5: ['name:silver'],
  gold_15: ['title:tycoon', 'kill:gold'],
  wonchars_4: ['base:rune'],
  wonchars_base: ['title:hero_of_all', 'avframe:rune'],
  slay_dark_lord: ['title:delver', 'base:obsidian'],
  bounty_3: ['title:bounty_hunter'],
  slay_eagle_king: ['title:eagle_bane', 'land:feather'],
  destiny_3: ['back:sylvan', 'land:petals'],
  deep_ruler: ['back:abyss'],
  deep_both: ['title:realm_ruler'],
  scales_3: ['name:jade', 'base:jade'],
  dragon_tower: ['aura:flame', 'name:ember', 'table:dragonhide'],
  one_talisman: ['dice:obsidian'],
  magic_lamp: ['back:flame'],
  werewolf: ['title:moonhowler', 'finale:bloodmoon'],
  nether_hunt: ['land:void'],
  pandora: ['hit:shadow'],
  ice_queen_hit: ['base:frost', 'aura:frost'],
  demon_lord_hit: ['aura:void'],
  endings_10: ['title:epic', 'back:doom', 'table:map'],
  extra_turn: ['title:time_thief', 'land:gold'],
  petrified: ['title:statue'],
  poor_win: ['title:ascetic'],
  light_win: ['title:minimalist', 'avframe:thorn'],
  align_3: ['title:weathervane'],
  long_game: ['avframe:moon'],
  games_200: ['title:dynasty', 'frame:frost', 'table:marble'],
  wins_50: ['aura:rune', 'frame:flame'],
  kills_500: ['kill:void'],
  casts_50: ['dice:jade'],
  casts_200: ['title:archmage', 'avframe:frost'],
  pvp_25: ['title:arena_king'],
  quests_10: ['title:warlock_hand'],
  talismans_20: ['avframe:dragon'],
};

const ACH_LIST: AchievementDef[] = [
  // ---------- 入门 ----------
  count('intro', 'first_game', '踏上旅途', '打完 1 局', '🥾', 'bronze', 'games', 1),
  once('intro', 'first_fight', '初试锋芒', '第一次赢下战斗', '🗡️', 'bronze'),
  once('intro', 'first_talisman', '护符在手', '第一次拿到护符', '✦', 'bronze'),
  once('intro', 'first_crown', '登临王冠', '第一次登上谕令王冠', '♛', 'silver'),
  count('intro', 'first_win', '初次凯旋', '第一次赢下一局', '🏆', 'silver', 'wins', 1),

  // ---------- 战斗 ----------
  once('combat', 'upset_5', '以弱胜强', '赢下一场战斗，对方的攻击基础值比你高 5 点以上', '⚖️', 'gold'),
  once('combat', 'streak_5', '势如破竹', '一局里连赢 5 场战斗', '🔥', 'silver'),
  once('combat', 'streak_10', '所向披靡', '一局里连赢 10 场战斗', '⚔️', 'gold'),
  once('combat', 'clutch', '背水一战', '只剩 1 条命时赢下战斗', '❤️', 'bronze'),
  once('combat', 'pvp_win', '狭路相逢', '在战斗中打赢另一名角色', '🤺', 'bronze'),
  once('combat', 'dragon_king', '屠龙王', '击败龙王，赢下这一局', '🐉', 'gold'),

  // ---------- 角色 ----------
  once('character', 'win_good', '光明的胜利', '用善良角色赢下一局', '😇', 'silver'),
  once('character', 'win_neutral', '中庸之道', '用中立角色赢下一局', '☯️', 'silver'),
  once('character', 'win_evil', '黑暗的胜利', '用邪恶角色赢下一局', '😈', 'silver'),
  once('character', 'comeback', '卷土重来', '阵亡后换了新角色，最后还赢了', '🔄', 'silver'),
  count('character', 'chars_10', '换个活法', '玩过 10 个不同的角色', '🎭', 'bronze', 'chars', 10),
  count('character', 'chars_base', '群英谱', `基础版的 ${BASE_CHAR_IDS.size} 个角色都玩过`, '📖', 'gold', 'chars_base', BASE_CHAR_IDS.size),
  count('character', 'chars_all', '万象众生', `全部 ${ALL_CHAR_IDS.size} 个角色都玩过`, '🌌', 'gold', 'chars', ALL_CHAR_IDS.size),

  // ---------- 扩展结局 ----------
  ...Object.entries(PACK_ENDINGS).map(([pack, x]) => once('expansion', `end_${pack}`, `${x.name}的终章`, `在【${x.name}】扩展的结局下赢下一局`, '📜', pack === 'dungeon' || pack === 'harbinger' ? 'bronze' : 'silver')),
  count('expansion', 'endings_5', '阅尽沧桑', '在 5 种不同的结局下各赢 1 局', '🗺️', 'gold', 'endings', 5),

  // ---------- 收集 ----------
  once('collect', 'talisman_3', '护符收藏家', '一局里拿到 3 个护符', '🔱', 'gold'),
  once('collect', 'objects_10', '满载而归', '同时带着 10 件物品', '🎒', 'silver'),
  once('collect', 'followers_5', '众星捧月', '同时带着 5 个随从', '👥', 'silver'),
  once('collect', 'str_12', '力大无穷', '力量达到 12', '💪', 'silver'),
  once('collect', 'craft_12', '博学通神', '技巧达到 12', '🔮', 'silver'),

  // ---------- 趣味 ----------
  once('fun', 'toad_win', '呱呱凯旋', '这局变过蟾蜍，最后还赢了', '🐸', 'gold', true),
  once('fun', 'reaper_3', '与死神周旋', '一局里被死神找上 3 次，还活着', '💀', 'gold', true),
  once('fun', 'die_3', '屡败屡战', '一局里阵亡 3 次', '⚰️', 'bronze', true),
  once('fun', 'regions_5', '四方游历', '一局里走过 5 个不同的区域', '🧭', 'silver'),

  // ---------- 长期 ----------
  count('long', 'games_10', '常客', '打完 10 局', '🍺', 'bronze', 'games', 10),
  count('long', 'games_50', '老冒险家', '打完 50 局', '🏰', 'gold', 'games', 50),
  count('long', 'wins_10', '十冠王', '赢下 10 局', '👑', 'gold', 'wins', 10),
  count('long', 'kills_25', '猎手', '累计击败 25 个敌人', '🏹', 'bronze', 'kills', 25),
  count('long', 'kills_100', '百战之魂', '累计击败 100 个敌人', '🛡️', 'gold', 'kills', 100),

  // =================== 第二批 ===================
  // ---------- 入门 ----------
  once('intro', 'first_spell', '初识魔法', '第一次施放法术', '🪄', 'bronze'),
  once('intro', 'first_buy', '开张大吉', '第一次在商店花金币买下东西', '🛒', 'bronze'),
  once('intro', 'first_quest', '术士的差事', '第一次完成术士任务', '📜', 'bronze'),

  // ---------- 战斗 ----------
  once('combat', 'pvp_3', '江湖恩怨', '一局里在战斗中击败其他角色 3 次', '🤺', 'silver'),
  once('combat', 'big_hit_20', '雷霆一击', '一场战斗的攻击点数达到 20', '⚡', 'silver'),
  once('combat', 'psy_win_5', '心灵之刃', '一局里赢下 5 场灵能战斗', '🧠', 'silver'),

  // ---------- 技巧 ----------
  once('skill', 'no_hurt_crown', '毫发无伤', '一条生命都没失去过，就登上了谕令王冠', '🛡', 'gold'),
  once('skill', 'quick_crown', '疾风登顶', '在自己的前 15 个回合里登上谕令王冠', '💨', 'gold'),
  once('skill', 'psy_only_win', '以心御力', '赢下一局，这局赢下的战斗至少 3 场、而且全是灵能战斗', '🔮', 'gold'),
  once('skill', 'fate_free_win', '不信天命', '一点命运都没花，就赢下了一局', '🎲', 'silver'),
  once('skill', 'casts_10', '法术狂潮', '一局里施放 10 个法术', '✨', 'silver'),
  once('skill', 'fate_10', '逆天改命', '一局里花掉 10 点命运', '🔁', 'silver'),
  once('skill', 'spells_4', '法术满怀', '同时握着 4 个法术', '📚', 'silver'),
  once('skill', 'str_craft_10', '文武双全', '一局里力量和技巧都练到 10', '☯️', 'silver'),
  once('skill', 'shop_5', '老主顾', '一局里在商店买下 5 样东西', '💰', 'bronze'),
  once('collect', 'gold_15', '富可敌国', '同时带着 15 金币', '🪙', 'silver'),

  // ---------- 角色（集章） ----------
  count('character', 'wonchars_4', '四海为家', '用 4 个不同的角色各赢 1 局', '🎖️', 'silver', 'wonchars', 4),
  count('character', 'wonchars_base', '群英集章', `用基础版的 ${BASE_CHAR_IDS.size} 个角色各赢 1 局`, '📮', 'gold', 'wonchars_base', BASE_CHAR_IDS.size),

  // ---------- 扩展 ----------
  once('expansion', 'slay_dark_lord', '地下城到底', '一路打到地下城最深处，击败黑暗领主', '🗝️', 'silver'),
  once('expansion', 'bounty_3', '赏金收割', '在城市里领取 3 张通缉令的赏金', '📃', 'silver'),
  once('expansion', 'slay_eagle_king', '鹰王坠落', '在鹰王之巢击败鹰王', '🦅', 'silver'),
  once('expansion', 'destiny_3', '天命所归', '同时持有 3 张天命', '🍀', 'silver'),
  once('expansion', 'deep_ruler', '深渊之主', '在深渊国度击败鼠后或亡灵领主', '🕳️', 'silver'),
  once('expansion', 'deep_both', '两界统治者', '一局里鼠后和亡灵领主都被你击败', '👑', 'gold', true),
  once('expansion', 'scales_3', '龙鳞猎人', '同时持有 3 枚龙鳞', '🐲', 'silver'),
  once('expansion', 'dragon_tower', '塔顶之人', '登上龙之塔顶的谕令王冠', '🗼', 'silver'),
  once('expansion', 'one_talisman', '唯一之主', '在【唯一护符】结局里把唯一护符握在手里', '💍', 'silver'),
  once('expansion', 'magic_lamp', '灯神听令', '拿到【神灯】', '🪔', 'bronze'),
  once('expansion', 'werewolf', '月下长嚎', '变成狼化者', '🐺', 'bronze', true),
  once('expansion', 'nether_hunt', '冥界猎手', '冥界猎物攒到 4 只', '🎯', 'silver'),
  once('expansion', 'pandora', '潘多拉之手', '打开潘多拉魔盒', '📦', 'bronze', true),
  once('expansion', 'ice_queen_hit', '破冰者', '让冰雪女王失去生命', '❄️', 'bronze'),
  once('expansion', 'demon_lord_hit', '撼动魔王', '让恶魔领主失去生命', '👹', 'bronze'),
  count('expansion', 'endings_10', '史诗编年', '在 10 种不同的结局下各赢 1 局', '🏛️', 'gold', 'endings', 10),

  // ---------- 趣味 ----------
  once('fun', 'extra_turn', '时间窃贼', '一局里多拿到一个回合', '⏳', 'bronze'),
  once('fun', 'petrified', '一动不动', '被美杜莎石化', '🗿', 'bronze', true),
  once('fun', 'poor_win', '两袖清风', '赢下一局时，身上一个金币都没有', '🍃', 'silver', true),
  once('fun', 'light_win', '轻装上阵', '赢下一局时，身上最多 1 件物品、没有随从', '🪶', 'gold', true),
  once('fun', 'align_3', '墙头草', '一局里善良、中立、邪恶三种阵营都当过', '🌾', 'bronze', true),
  once('fun', 'long_game', '持久战', '一局里自己进行了 60 个回合', '🕰️', 'bronze'),

  // ---------- 长期（多级） ----------
  count('long', 'games_200', '冒险世家', '打完 200 局', '🏯', 'gold', 'games', 200),
  count('long', 'wins_50', '王冠收藏家', '赢下 50 局', '💎', 'gold', 'wins', 50),
  count('long', 'kills_500', '万夫莫敌', '累计击败 500 个敌人', '☠️', 'gold', 'kills', 500),
  count('long', 'casts_50', '魔导学徒', '累计施放 50 个法术', '📖', 'bronze', 'casts', 50),
  count('long', 'casts_200', '大法师', '累计施放 200 个法术', '🧙', 'gold', 'casts', 200),
  count('long', 'pvp_25', '竞技场之王', '累计在战斗中击败其他角色 25 次', '🏟️', 'silver', 'pvp', 25),
  count('long', 'quests_10', '术士的左右手', '累计完成 10 个术士任务', '🧾', 'silver', 'quests', 10),
  count('long', 'talismans_20', '护符行家', '累计拿到 20 张护符', '🧿', 'silver', 'talismans', 20),
];

export const ACHIEVEMENTS: AchievementDef[] = ACH_LIST.map((a) => (ACH_REWARDS[a.id]?.length ? { ...a, reward: ACH_REWARDS[a.id] } : a));

export const ACH: Record<string, AchievementDef> = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));

/** 全部点数 */
export const TOTAL_POINTS = ACHIEVEMENTS.reduce((s, a) => s + RARITY[a.rarity].points, 0);

/** 按进度（计数器总数）已经达成的累计类成就 */
export function progressUnlocks(totals: Partial<Record<string, number>>): string[] {
  return ACHIEVEMENTS.filter((a) => a.counter && (totals[a.counter] ?? 0) >= a.goal!).map((a) => a.id);
}

/** 已解锁成就的点数 */
export const pointsOf = (ids: Iterable<string>) => [...ids].reduce((s, id) => s + (ACH[id] ? RARITY[ACH[id].rarity].points : 0), 0);

// ---------------------------------------------------------------------------
// 上报格式与校验（服务端用；客户端组包时也按这个来）
// ---------------------------------------------------------------------------

export interface AchUnlock { id: string; at: number }
export interface AchProgress { counter: ProgressKey; event: string; amount: number }
export interface AchReport { unlocks: AchUnlock[]; progress: AchProgress[] }

/** GET /api/achievements 的返回 */
export interface AchMine {
  unlocks: Record<string, number>;
  /** 计数器总数（含 charwin:<角色>） */
  totals: Partial<Record<string, number>>;
}

/** 一次最多上报多少条 */
export const REPORT_MAX = 300;

/** 单个事件的数值上限：一局击败的敌人再多也到不了这么多；集合类的每个事件只能是 1 */
function maxAmount(c: ProgressKey): number {
  return PER_GAME_MAX[c as CounterKey] ?? 1;
}

/** 这个事件对这个计数器是否有效 */
function eventOk(c: ProgressKey, ev: string): boolean {
  if (c === 'chars') return ALL_CHAR_IDS.has(ev);
  if (c === 'chars_base' || c === 'wonchars_base') return BASE_CHAR_IDS.has(ev);
  if (c === 'wonchars') return ALL_CHAR_IDS.has(ev);
  if (c === 'endings') return ALL_ENDINGS.has(ev);
  return /^[A-Za-z0-9:_-]{1,64}$/.test(ev);
}

/**
 * 校验并整理上报内容：丢掉不认识的成就、不合法的计数；累计类成就不收客户端的解锁（服务端按进度自己算）。
 * 返回错误文字表示整体格式不对。
 */
export function sanitizeReport(raw: unknown, now = Date.now()): AchReport | string {
  if (!raw || typeof raw !== 'object') return '上报格式不对';
  const r = raw as { unlocks?: unknown; progress?: unknown };
  const ul = Array.isArray(r.unlocks) ? r.unlocks : [];
  const pg = Array.isArray(r.progress) ? r.progress : [];
  if (ul.length + pg.length > REPORT_MAX) return `一次最多上报 ${REPORT_MAX} 条`;
  const unlocks: AchUnlock[] = [];
  for (const x of ul) {
    const { id, at } = (x ?? {}) as { id?: unknown; at?: unknown };
    if (typeof id !== 'string' || !ACH[id] || ACH[id].counter) continue;
    // 时间：离线攒下的可以早，但不能比现在晚
    const t = typeof at === 'number' && Number.isFinite(at) && at > 0 ? Math.min(Math.floor(at), now) : now;
    unlocks.push({ id, at: t });
  }
  const progress: AchProgress[] = [];
  for (const x of pg) {
    const { counter, event, amount } = (x ?? {}) as { counter?: unknown; event?: unknown; amount?: unknown };
    if (typeof counter !== 'string') continue;
    const cw = /^charwin:([a-z0-9_]+)$/.exec(counter);
    if (!(counter in COUNTERS) && !(cw && ALL_CHAR_IDS.has(cw[1]))) continue;
    const c = counter as ProgressKey;
    if (typeof event !== 'string' || !eventOk(c, event)) continue;
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) continue;
    progress.push({ counter: c, event, amount: Math.min(Math.floor(amount), maxAmount(c)) });
  }
  return { unlocks, progress };
}
