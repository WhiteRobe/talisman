// 声音系统的公共类型（首屏的 audio.ts 和按需加载的引擎共用，只有类型，不占体积）

export type Sfx =
  | 'click' | 'hover' | 'dice' | 'card' | 'flip' | 'turn' | 'step' | 'clash' | 'win' | 'hit' | 'tie' | 'coin' | 'heal' | 'gain'
  | 'spell' | 'toad' | 'death' | 'portal' | 'thunder' | 'victory' | 'defeat'
  | 'impact' | 'growl' | 'roar' | 'howl' | 'wail' | 'elemental' | 'demon' | 'fire' | 'bell' | 'whoosh' | 'chime' | 'curse' | 'night' | 'dawn';

/** 战斗类型：刀剑 / 徒手与爪牙 / 灵能 / 法术 */
export type FightKind = 'blade' | 'brawl' | 'psychic' | 'magic';

export interface SfxOpts {
  /** 数量：骰子颗数、金币数 */
  n?: number;
  /** 倍速（动画时长倍数）：有内部时间线的音效（抽牌、掷骰）跟着动画拉长或缩短 */
  sp?: number;
  kind?: FightKind;
}

/**
 * 曲目：首页 / 外域 / 中域 / 内域 / 王冠争夺 / 地下城 / 城市 / 高地 / 林地 / 鼠后巢穴（深渊国度）/ 血月之夜，
 * 以及扩展：龙之国度与龙之塔 / 火焰之地 / 冰霜之地 / 亡灵领域 / 大灾变
 */
export type Track =
  | 'menu' | 'outer' | 'middle' | 'inner' | 'crown' | 'dungeon' | 'city' | 'highland' | 'woodland' | 'deep' | 'night'
  | 'dragon' | 'fire' | 'frost' | 'wraith' | 'ruin';

/** 短乐句：关键时刻的 1–3 秒标志性旋律，播放时背景音乐让开 */
export type Stinger = 'talisman' | 'crown' | 'death' | 'out' | 'toad' | 'levelup' | 'achievement' | 'reveal' | 'victory' | 'defeat' | 'yourturn';

export interface Mood {
  /** 有人登上王冠、末日倒计时快到了 */
  tension?: boolean;
  /** 自己只剩 1 条生命 */
  low?: boolean;
}

export interface AudioPrefs {
  music: boolean;
  sfx: boolean;
  musicVol: number;
  sfxVol: number;
  /** 主音量（乘在音乐、音效、环境音上） */
  masterVol: number;
  /** 环境音：风声、虫鸣、水滴、人声……跟着正在行动的角色所在区域换 */
  ambient: boolean;
  ambientVol: number;
  /** 按区域切换背景音乐（关掉时对局里一直放外域的曲子） */
  regional: boolean;
  /** 动态音乐：战斗时加鼓点、有人登上王冠时变紧张、只剩 1 条生命时有心跳 */
  dynamic: boolean;
  /** 界面音效：点按钮、悬停时的轻响 */
  ui: boolean;
}
