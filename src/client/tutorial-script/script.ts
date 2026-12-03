// 剧本教学（只有基础版）：固定的开局、骰子、牌堆顶，以及一步步的引导。
// 纯数据 + 纯函数，不碰界面：教学关的界面（Coach）和测试共用这一份。
import { ENGINE_VERSION } from '../../engine/game';
import { DEFAULT_OPTIONS, type Choice, type GameSetup } from '../../engine/types';
import type { GameView } from '../../engine/view';

/**
 * 教学关的开局：你（战士）对一个原地休息的 AI（矮人），只开基础版。
 * 走完你的第 3 个回合就结束。骰子、牌堆顶都按剧本来：
 * - 第 1 回合：移动掷 1 → 田野抽到哥布林；战斗你掷 5、3（战士取大的 5），哥布林掷 2：9 对 4，赢
 * - 第 2 回合：移动掷 2 → 平原抽到剑，拿走
 * - 第 3 回合：移动掷 2 → 田野抽到狼；你掷 1、1，狼掷 6：6 对 8 要输；花 1 点命运重掷出 6：11 对 8，赢。
 *   回合结束时战利品（哥布林 2 + 狼 2）攒够 3 点，换 1 点力量
 */
export const TUTORIAL_SETUP: GameSetup = {
  seed: 20261203,
  v: ENGINE_VERSION,
  seats: [{ name: '你', ai: false }, { name: 'AI·贝琳', ai: true }],
  // 战利品换属性调低到 3 点（正式对局默认 7 点），一局里就能换上
  options: { ...DEFAULT_OPTIONS, trophy: 3, charPick: 'random', packs: ['base'], variants: [], ending: 'command' },
  script: {
    chars: ['warrior', 'dwarf'],
    dice: [1, 5, 3, 2, 2, 2, 1, 1, 6, 6],
    adventure: ['goblin', 'sword', 'wolf'],
    idle: [1],
    end: { seat: 0, turns: 3, reason: '完成了教学关' },
  },
};

/** 教学关里你的座位 */
export const ME = 0;

/** 高亮的一处：CSS 选择器，可附一句贴在旁边的小标签 */
export interface Spot {
  sel: string;
  label?: string;
  /** 标签放哪：框内左上（缺省）、框的正中、框的上方 */
  at?: 'corner' | 'center' | 'above';
}

export interface TutStep {
  id: string;
  title: string;
  text: string | ((v: GameView) => string);
  /**
   * 这一步要玩家点的选项（托盘上的值；是格子时版图上的格子也能点）。
   * 返回 null 表示这一步不用操作，点“下一步”推进
   */
  want?: (v: GameView) => Choice | null;
  /** 局面满足时自动进入下一步（有 want 的步骤必须有） */
  done?: (v: GameView) => boolean;
  /** 额外高亮的东西（want 对应的托盘选项 / 格子会自动高亮） */
  spots?: (v: GameView) => Spot[];
  /** 最后一步：卡片上换成“完成”按钮 */
  last?: boolean;
}

const tag = (v: GameView) => v.decision?.tag;
const prompt = (v: GameView) => v.decision?.prompt ?? '';
const has = (v: GameView, x: Choice) => !!v.decision?.options.some((o) => o.v === x);
/** 回合开始先掷骰，进了移动就点目标格 */
const moveTo = (space: string) => (v: GameView): Choice | null => (tag(v) === 'turnMenu' && has(v, 'roll') ? 'roll' : tag(v) === 'move' && has(v, space) ? space : null);
const mine = (stat: string): Spot => ({ sel: `.pmini[data-seat="${ME}"] [data-stat="${stat}"], .pcard[data-seat="${ME}"] [data-stat="${stat}"]` });

export const STEPS: TutStep[] = [
  {
    id: 'ui', title: '欢迎来到圣符国度',
    text: '先认一下桌面：左边是你的角色和手牌，中间是版图，要你选择时，选项会出现在版图下方的托盘里，右边是发生过的事。这一局大概 5 分钟，跟着亮起来的地方点就行。',
    spots: () => [
      { sel: '.g-left', label: '你的角色', at: 'center' },
      { sel: '.board-wrap', label: '版图' },
      { sel: '.board-wrap > .tray', label: '行动托盘', at: 'above' },
      { sel: '.g-right', label: '日志', at: 'center' },
    ],
  },
  {
    id: 'roll', title: '掷骰移动',
    text: '每个回合先掷 1 颗骰，按点数往左或往右走几格。点托盘上的“掷骰移动”。',
    want: (v) => (tag(v) === 'turnMenu' ? 'roll' : null),
    done: (v) => tag(v) === 'move',
  },
  {
    id: 'move', title: '选个地方停下',
    text: '掷出 1，左右各有一格能去，发光的就是。点田野：田野会让你抽 1 张冒险牌。',
    want: (v) => (tag(v) === 'move' ? 'o19' : null),
    done: (v) => tag(v) === 'fight',
  },
  {
    id: 'fight', title: '打哥布林',
    text: '抽到一只哥布林，要开打了。双方各掷 1 颗骰，攻击点数 = 力量 + 骰子，大的赢。你的力量是 4，哥布林是 2。战士还有个好处：掷 2 颗骰，取大的那颗。',
    want: (v) => (tag(v) === 'fight' ? 'roll' : null),
    done: (v) => tag(v) === 'turnMenu',
    spots: () => [mine('str')],
  },
  {
    id: 'trophy', title: '打赢了',
    text: '9 对 4，赢了！打死的哥布林留作战利品，力量 2 点。战利品攒够点数就能换 1 点力量。正式对局要 7 点，教学关调成了 3 点。AI 贝琳这一局在休息，不用管它。',
    spots: () => [{ sel: '.g-left .hand-grp.g-tro', label: '战利品', at: 'above' }],
  },
  {
    id: 'move2', title: '再走一步',
    text: '新的回合。先掷骰，再点亮着的平原。',
    want: moveTo('o21'),
    done: (v) => tag(v) === 'take',
  },
  {
    id: 'take', title: '捡到一把剑',
    text: '平原上抽到了一把剑。点“拿走【剑】”把它收进背包。',
    want: (v) => (tag(v) === 'take' ? v.decision!.options.find((o) => o.label.includes('剑'))?.v ?? null : null),
    done: (v) => tag(v) === 'turnMenu',
  },
  {
    id: 'bag', title: '背包',
    text: '剑放进了背包，战斗时力量 +1。身上最多带 4 件物品，左下角的“手牌”里都能看到，鼠标放上去能看效果。',
    spots: () => [mine('objects'), { sel: '.g-left .hand-grp.g-obj', label: '物品', at: 'above' }],
  },
  {
    id: 'move3', title: '去下一块田野',
    text: '再掷一次骰，这次去另一块田野，看看还能抽到什么。',
    want: moveTo('o23'),
    done: (v) => tag(v) === 'fight',
  },
  {
    id: 'fight2', title: '一匹狼',
    text: '这回是狼，力量 2。你有力量 4，加上剑的 1 点，一共 5。点“开打”。',
    want: (v) => (tag(v) === 'fight' ? 'roll' : null),
    done: (v) => tag(v) === 'yesno' && /重掷/.test(prompt(v)),
  },
  {
    id: 'reroll', title: '手气不好？花命运重掷',
    text: '你掷出两个 1，6 对 8，要输了。输了会失去 1 条生命。花 1 点命运，可以把骰子重掷一次。点“重掷”。',
    want: (v) => (tag(v) === 'yesno' && /重掷/.test(prompt(v)) ? 'yes' : null),
    done: (v) => /战利品/.test(prompt(v)) || v.phase === 'over',
    spots: () => [mine('fate')],
  },
  {
    id: 'trade', title: '战利品换属性',
    text: '重掷出 6，11 对 8，赢了！哥布林和狼一共 4 点，够换了。点“换”，力量 +1。',
    want: (v) => (/战利品/.test(prompt(v)) ? 'yes' : null),
    done: (v) => v.phase === 'over',
    spots: () => [mine('str')],
  },
  {
    id: 'regions', title: '往里走，去拿王冠',
    text: '版图分三圈：最外圈是外域，敌人弱；中间是中域，更危险；最里面是内域，每格都是一道难关。中央就是谕令王冠，要带着护符才进得去。先登上王冠、施放谕令术把别人都淘汰，就赢了。',
    spots: () => [{ sel: '.board-wrap' }],
  },
  {
    id: 'finish', title: '教学完成！',
    text: '核心玩法就这些：掷骰移动、遭遇格子和冒险牌、打敌人攒战利品、关键时刻花命运。现在可以开一局正式对局了。开了扩展的话，碰到新玩法时我会在对局里再提醒你。',
    last: true,
  },
];

/** 局面已经越过的步骤自动跳过：找出当前该停在哪一步（from 之后第一个还没完成的） */
export function settle(i: number, v: GameView): number {
  while (i < STEPS.length - 1) {
    const s = STEPS[i];
    if (!s.done || !s.done(v)) break;
    i++;
  }
  return i;
}
