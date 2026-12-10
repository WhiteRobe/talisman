// 剧本教学（只有基础版）：三章，每章固定的开局、骰子、牌堆顶，以及一步步的引导。
// 纯数据 + 纯函数，不碰界面：教学关的界面（Coach）和测试共用这一份。
import { ENGINE_VERSION } from '../../engine/game';
import { DEFAULT_OPTIONS, type Choice, type GameScript, type GameSetup } from '../../engine/types';
import type { GameView } from '../../engine/view';

/** 教学关里你的座位 */
export const ME = 0;
/** AI 贝琳的座位 */
export const AI = 1;

/** 三章共用的开局：你（战士）对一个原地休息的 AI（矮人），只开基础版 */
function setupOf(script: GameScript): GameSetup {
  return {
    seed: 20261203,
    v: ENGINE_VERSION,
    seats: [{ name: '你', ai: false }, { name: 'AI·贝琳', ai: true }],
    // 战利品换属性调低到 3 点（正式对局默认 7 点），一局里就能换上
    options: { ...DEFAULT_OPTIONS, trophy: 3, charPick: 'random', packs: ['base'], variants: [], ending: 'command' },
    script: { chars: ['warrior', 'dwarf'], idle: [AI], ...script },
  };
}

/**
 * 第一章：从酒馆出发，走完你的第 3 个回合就结束。
 * - 第 1 回合：移动掷 1 → 田野抽到哥布林；战斗你掷 5、3（战士取大的 5），哥布林掷 2：9 对 4，赢
 * - 第 2 回合：移动掷 2 → 平原抽到剑，拿走
 * - 第 3 回合：移动掷 2 → 田野抽到狼；你掷 1、1，狼掷 6：6 对 8 要输；花 1 点命运重掷出 6：11 对 8，赢。
 *   回合结束时战利品（哥布林 2 + 狼 2）攒够 3 点，换 1 点力量
 */
export const TUTORIAL_SETUP: GameSetup = setupOf({
  dice: [1, 5, 3, 2, 2, 2, 1, 1, 6, 6],
  adventure: ['goblin', 'sword', 'wolf'],
  end: { seat: ME, turns: 3, reason: '完成了第一章' },
});

/**
 * 第二章：已经成长过的战士（力量 6、智力 4，带着剑和盔甲），站在哨兵桥旁边的树林。命运先清零，免得每次掷骰都问要不要重掷。
 * - 第 1 回合：移动掷 2 → 经哨兵桥过河；你掷 6、3（取 6），哨兵掷 2：13 对 11，赢；落在中域丘陵，抽到天使（中立不受影响）
 * - 第 2 回合：移动掷 4 → 城堡（托盘里能看到路过威能之门也能停下来开门）
 * - 第 3 回合：移动掷 3 → 神殿；祈祷掷 4、6 = 10，拿到护符
 * - 第 4 回合：移动掷 5，路过威能之门停下；用力量开门，掷 3、2 = 5 ≤ 6，进门到危难平原。走完这个回合结束
 */
export const MIDDLE_SETUP: GameSetup = setupOf({
  dice: [2, 6, 3, 2, 4, 3, 4, 6, 5, 3, 2],
  adventure: ['angel'],
  start: [{ space: 'o3', str: 6, craft: 4, fate: 0, gold: 2, objects: ['sword', 'armour'] }],
  end: { seat: ME, turns: 4, reason: '完成了第二章' },
});

/**
 * 第三章：带着护符的战士（力量 8、智力 5），站在危难平原；AI 在外域城市，只剩 1 条生命。
 * - 第 1 回合：走到地穴；掷 1、2、3 = 6，减力量 8 不到 0，留在原地
 * - 第 2 回合：走到死神；你掷 5、6 = 11，死神掷 3、4 = 7，赢
 * - 第 3 回合：走到狼人巢穴；狼人力量掷 3、4 = 7；你掷 5、2（取 5），狼人掷 3：14 对 10，赢
 * - 第 4、5 回合：烈焰谷（有护符才能进）→ 谕令王冠
 * - 第 6 回合：施放谕令术掷 5，AI 失去最后 1 条生命；有人登上过王冠，阵亡直接出局，你获胜
 */
export const CROWN_SETUP: GameSetup = setupOf({
  dice: [1, 2, 3, 5, 6, 3, 4, 3, 4, 5, 2, 3, 5],
  start: [
    { space: 'i0', str: 8, craft: 5, fate: 0, gold: 3, objects: ['sword', 'armour'], talismans: 1 },
    { space: 'o12', lives: 1 },
  ],
});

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
  /** 手机竖屏（角色在上方横排、日志在右边抽屉、没有鼠标）上换用的说法 */
  phone?: string;
  /**
   * 这一步要玩家点的选项（托盘上的值；是格子时版图上的格子也能点）。
   * 返回 null 表示这一步不用操作，点“下一步”推进
   */
  want?: (v: GameView) => Choice | null;
  /** 局面满足时自动进入下一步（有 want 的步骤必须有） */
  done?: (v: GameView) => boolean;
  /** 额外高亮的东西（want 对应的托盘选项 / 格子会自动高亮） */
  spots?: (v: GameView) => Spot[];
  /** 引导卡放在版图正中（开场白） */
  center?: boolean;
  /** 最后一步：卡片上换成“下一章 / 回首页”等按钮 */
  last?: boolean;
}

export interface Chapter {
  id: 'journey' | 'middle' | 'crown';
  /** 第几章（中文） */
  no: string;
  title: string;
  /** 大概要几分钟 */
  mins: string;
  /** 章节页上列出的“学到什么” */
  learn: string[];
  setup: GameSetup;
  steps: TutStep[];
}

const tag = (v: GameView) => v.decision?.tag;
const prompt = (v: GameView) => v.decision?.prompt ?? '';
const has = (v: GameView, x: Choice) => !!v.decision?.options.some((o) => o.v === x);
const at = (v: GameView) => v.players[ME].space;
/** 回合开始先掷骰，进了移动就点目标（格子或托盘选项） */
const moveTo = (dest: string) => (v: GameView): Choice | null => (tag(v) === 'turnMenu' && has(v, 'roll') ? 'roll' : tag(v) === 'move' && has(v, dest) ? dest : null);
/** 内域：回合开始点“移动”，再点下一格 */
const stepTo = (space: string) => (v: GameView): Choice | null => (tag(v) === 'turnMenu' && has(v, 'inner') ? 'inner' : tag(v) === 'move' && has(v, space) ? space : null);
const fightRoll = (v: GameView): Choice | null => (tag(v) === 'fight' && has(v, 'roll') ? 'roll' : null);
const stat = (seat: number, s: string, label?: string, pos?: Spot['at']): Spot => ({ sel: `.pmini[data-seat="${seat}"] [data-stat="${s}"], .pcard[data-seat="${seat}"] [data-stat="${s}"]`, label, at: pos });
const mine = (s: string, label?: string, pos?: Spot['at']) => stat(ME, s, label, pos);
const space = (id: string, label?: string, pos?: Spot['at']): Spot => ({ sel: `.board-wrap .map .sp[data-sp="${id}"]`, label, at: pos });
const OBJ: Spot = { sel: '.g-left .hand-grp.g-obj', label: '物品', at: 'above' };

// =====================================================================
// 第一章：踏上旅途
// =====================================================================

const JOURNEY: TutStep[] = [
  {
    id: 'ui', title: '欢迎来到圣符国度', center: true,
    text: '先认一下桌面：左边是你的角色和手牌，中间是版图，要你选择时，选项会出现在版图下方的托盘里，右边是发生过的事。跟着亮起来的地方点就行。',
    phone: '先认一下桌面：最上面一排是各位角色，中间是版图，左上角的小签是你的手牌；要你选择时，选项会出现在下方的托盘里；发生过的事在右边的“日志”抽屉里。跟着亮起来的地方点就行。',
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
    want: fightRoll,
    done: (v) => tag(v) === 'turnMenu',
    spots: () => [mine('str')],
  },
  {
    id: 'trophy', title: '打赢了',
    text: '9 对 4，赢了！打死的哥布林留作战利品，力量 2 点。战利品攒够点数就能换 1 点力量。正式对局要 7 点，教学关调成了 3 点。AI 贝琳在休息，不用管它。',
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
    phone: '剑放进了背包，战斗时力量 +1。身上最多带 4 件物品，点左上角的“手牌”就能看到，再点一下牌看效果。',
    spots: () => [mine('objects'), OBJ],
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
    want: fightRoll,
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
    id: 'finish', title: '第一章完成！',
    text: '外域的日常就这些：掷骰移动、遭遇格子和冒险牌、打敌人攒战利品、关键时刻花命运。版图分三圈，越往里越危险，正中是谕令王冠。下一章带你过河，进入中域。',
    last: true,
  },
];

// =====================================================================
// 第二章：进入中域
// =====================================================================

const MIDDLE: TutStep[] = [
  {
    id: 'm-intro', title: '第二章：进入中域', center: true,
    text: '几个回合过去，你已经成长了：力量 6、智力 4，背着剑和盔甲。现在站在外域的树林里，旁边就是哨兵桥。这一章要过河、拿护符、打开威能之门。',
    spots: () => [mine('str'), mine('craft'), space('o4', '哨兵桥', 'above')],
  },
  {
    id: 'bridge', title: '过河去中域',
    text: '河对面是中域。走哨兵桥过河，要先打赢守桥的哨兵；带着木筏也能直接划到正对面，不用打。先掷骰，再点桥对面亮着的丘陵。',
    want: moveTo('m3'),
    done: (v) => tag(v) === 'fight',
  },
  {
    id: 'sentinel', title: '战胜哨兵',
    text: '哨兵力量 9，比外域的怪物强多了。你力量 6，加上剑一共 7，再掷 2 颗骰取大的。打输了就停在桥头，过不去。点“开打”。',
    want: fightRoll,
    done: (v) => at(v) === 'm3' && tag(v) === 'turnMenu',
    spots: () => [mine('str')],
  },
  {
    id: 'm-danger', title: '欢迎来到中域',
    text: '13 对 11，过桥了！中域更危险：抽到的敌人更强，有的格子会直接扣生命，比如沙漠和深渊。以后从中域回外域走桥，不用再打哨兵。',
    spots: () => [space('m3', '中域', 'above')],
  },
  {
    id: 'castle', title: '往神殿走',
    text: '护符是进内域深处的钥匙，神殿祈祷有机会拿到。神殿在左下角，先掷骰走到城堡。托盘里那个“试着打开威能之门”：掷骰路过门口就能停下来开门，这次先不急。',
    want: moveTo('m15'),
    done: (v) => at(v) === 'm15',
    spots: (v) => (tag(v) === 'move' ? [{ sel: '.board-wrap > .tray .tile[data-v="portal"]', label: '路过也能开门', at: 'above' }] : [space('m12', '神殿', 'above')]),
  },
  {
    id: 'temple', title: '去神殿祈祷',
    text: '再掷一次，点亮着的神殿。在神殿会自动祈祷：掷 2 颗骰，结果有好有坏。',
    want: moveTo('m12'),
    done: (v) => at(v) === 'm12',
  },
  {
    id: 'talisman', title: '拿到护符！',
    text: '祈祷掷出 10，得到一张护符！没有护符就进不了内域最深处的烈焰谷，也就上不了王冠。术士洞穴的任务也能换护符，这次走神殿更快。',
    spots: () => [mine('objects'), OBJ],
  },
  {
    id: 'portal', title: '去威能之门',
    text: '威能之门在左上角，是进内域的大门。掷骰，然后点托盘上的“试着打开威能之门”。',
    want: moveTo('portal'),
    done: (v) => tag(v) === 'choice' && /威能之门/.test(prompt(v)),
    spots: () => [space('m0', '威能之门', 'above')],
  },
  {
    id: 'open', title: '打开威能之门',
    text: '开门有两种办法：力量破门，或者智力撬锁。掷 2 颗骰，总点数不超过这项属性就进门；超过了留在门口，这项属性还要 −1。你力量 6，选力量破门。',
    want: (v) => (tag(v) === 'choice' && /威能之门/.test(prompt(v)) ? 'str' : null),
    done: (v) => v.phase === 'over',
    spots: () => [mine('str'), mine('craft')],
  },
  {
    id: 'm-finish', title: '第二章完成！',
    text: '3 + 2 = 5，没超过 6，门开了！你站在危难平原，内域的起点。下一章：闯过内域的考验，登上谕令王冠。',
    last: true,
  },
];

// =====================================================================
// 第三章：夺取王冠
// =====================================================================

const CROWN: TutStep[] = [
  {
    id: 'c-intro', title: '第三章：夺取王冠', center: true,
    text: '你带着护符，力量 8，站在内域入口的危难平原。贝琳还在外域，只剩 1 条生命。这一章，去登上谕令王冠。',
    spots: () => [{ ...OBJ, label: '护符' }, stat(AI, 'lives', '贝琳的生命'), space('crown', '谕令王冠', 'above')],
  },
  {
    id: 'inner1', title: '内域：一步一关',
    text: '内域每回合只能走 1 格，而且每一格都是一道考验。两条路都通往烈焰谷，这次走地穴这边。点“移动”，再点地穴。',
    want: stepTo('i7'),
    done: (v) => at(v) === 'i7',
  },
  {
    id: 'crypt', title: '地穴',
    text: '地穴：掷 3 颗骰，总点数减去你的力量。结果越大被送得越远，最远会被扔回外域。你掷出 6，减 8 不到 0，留在原地。力量高就是好走。',
    spots: () => [mine('str')],
  },
  {
    id: 'inner2', title: '和死神掷骰',
    text: '下一格是死神：你和死神各掷 2 颗骰，你的大才能接着走；小了失去 1 条生命，下回合再比。点“移动”，再点死神。',
    want: stepTo('i6'),
    done: (v) => at(v) === 'i6',
  },
  {
    id: 'inner3', title: '狼人巢穴',
    text: '11 对 7，赢了死神！前面是狼人巢穴，狼人的力量现掷 2 颗骰决定。走过去。',
    want: stepTo('i5'),
    done: (v) => tag(v) === 'fight',
  },
  {
    id: 'wolf', title: '打狼人',
    text: '狼人力量 7。你力量 8，加上剑一共 9。内域的怪物不能回避，输了下回合还得接着打。点“开打”。',
    want: fightRoll,
    done: (v) => at(v) === 'i5' && tag(v) === 'turnMenu',
  },
  {
    id: 'valley', title: '烈焰谷',
    text: '14 对 10，赢了！前面是烈焰谷：没有护符的人走到这儿只能回头。你有护符，进！',
    want: stepTo('i4'),
    done: (v) => at(v) === 'i4',
    spots: () => [{ ...OBJ, label: '护符' }],
  },
  {
    id: 'climb', title: '登上王冠',
    text: '谕令王冠只能从烈焰谷上去。就差最后一步了。',
    want: stepTo('crown'),
    done: (v) => at(v) === 'crown',
  },
  {
    id: 'crown-rule', title: '你登上了谕令王冠！',
    text: '从现在起规则变了：谁阵亡就直接出局，不能再换新角色。你每回合可以施放谕令术：掷 1 颗骰，4–6 其他所有角色各失去 1 条生命。',
    spots: () => [space('crown'), stat(AI, 'lives')],
  },
  {
    id: 'command', title: '施放谕令术',
    text: '轮到你了。点“施放谕令术”，看贝琳能不能撑过去。',
    want: (v) => (tag(v) === 'turnMenu' && has(v, 'command') ? 'command' : null),
    done: (v) => v.phase === 'over',
  },
  {
    id: 'c-finish', title: '你赢了！',
    text: '掷出 5！贝琳失去最后 1 条生命，出局，王国归你了。三章都学完了，去开一局正式对局吧。开了扩展的话，碰到新玩法时会在对局里按情况提醒你。',
    last: true,
  },
];

export const CHAPTERS: Chapter[] = [
  {
    id: 'journey', no: '第一章', title: '踏上旅途', mins: '约 4 分钟', setup: TUTORIAL_SETUP, steps: JOURNEY,
    learn: ['看懂桌面，掷骰移动', '抽冒险牌、打怪物', '拿物品，背包', '花命运重掷，战利品换属性'],
  },
  {
    id: 'middle', no: '第二章', title: '进入中域', mins: '约 4 分钟', setup: MIDDLE_SETUP, steps: MIDDLE,
    learn: ['走哨兵桥，战胜哨兵', '中域有多危险', '神殿祈祷拿护符', '打开威能之门'],
  },
  {
    id: 'crown', no: '第三章', title: '夺取王冠', mins: '约 5 分钟', setup: CROWN_SETUP, steps: CROWN,
    learn: ['内域每格一道考验', '烈焰谷要护符', '登上谕令王冠', '施放谕令术，赢下对局'],
  },
];

/** 第一章的步骤（旧名字，保留给老代码） */
export const STEPS = JOURNEY;

/** 局面已经越过的步骤自动跳过：找出当前该停在哪一步（from 之后第一个还没完成的） */
export function settle(i: number, v: GameView, steps: TutStep[] = STEPS): number {
  while (i < steps.length - 1) {
    const s = steps[i];
    if (!s.done || !s.done(v)) break;
    i++;
  }
  return i;
}
