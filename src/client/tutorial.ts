// 新手引导：按局面触发的提示（每条每局只出现一次）。启用了哪些扩展，就额外介绍哪些扩展的机制。
import { SPACE } from '../data';
import type { GameView } from '../engine/view';
import { MANUAL } from './manual';

export interface Tip {
  id: string;
  /** 基础规则为 'base'；扩展的提示只在启用该扩展时出现 */
  pack: string;
  title: string;
  text: string;
  /** 附带的条目（扩展总览用）；随局面算出 */
  list?: (v: GameView) => { title: string; text: string }[];
  /** 对应的手册章节（“查看手册”跳过去） */
  manual?: string;
  when: (v: GameView) => boolean;
}

const me = (v: GameView) => (v.me !== null ? v.players[v.me] : null);
const myRegion = (v: GameView) => {
  const p = me(v);
  return p ? SPACE[p.space]?.region : undefined;
};
const tag = (v: GameView) => v.decision?.tag;
const hasOpt = (v: GameView, re: RegExp) => !!v.decision?.options.some((o) => re.test(String(o.v)) || re.test(o.label));
const brief = (id: string) => MANUAL.find((m) => m.id === id)?.brief ?? '';

export const TIPS: Tip[] = [
  // ---------- 基础 ----------
  { id: 'pick', pack: 'base', title: '选择角色', manual: 'stats', when: (v) => tag(v) === 'pickChar',
    text: '每个角色的力量、技巧、生命、命运和特殊能力都不同。新手挑力量或技巧高、能力好懂的角色就行。卡片上写着出发的格子和阵营。' },
  { id: 'welcome', pack: 'base', title: '欢迎来到圣符国度', manual: 'goal', when: (v) => !!me(v)?.char,
    text: brief('goal') + ' 上方是各角色的属性，右侧是冒险日志，操作都在版图下沿的面板里。随时点顶栏的“📖 手册”查规则。' },
  { id: 'turn', pack: 'base', title: '你的回合', manual: 'turn', when: (v) => tag(v) === 'turnMenu',
    text: '先选“掷骰移动”。如果有回合开始能用的法术或物品，也会列在这里。快捷键：数字键选择，空格选第一个。' },
  { id: 'move', pack: 'base', title: '选择目的地', manual: 'turn', when: (v) => tag(v) === 'move',
    text: '能去的格子在版图上发光，直接点击它，或在面板里选。鼠标停在格子上能看到格子文字和上面的牌。' },
  { id: 'fight', pack: 'base', title: '战斗', manual: 'combat', when: (v) => tag(v) === 'fight' || /战斗|对决/.test(v.decision?.prompt ?? ''),
    text: brief('combat') + ' 输了失去 1 条生命并结束回合，平手也结束回合。打不过时可以考虑回避（如果有选项）。' },
  { id: 'reroll', pack: 'base', title: '用命运重掷', manual: 'combat', when: (v) => tag(v) === 'reroll' || hasOpt(v, /重掷/),
    text: '花 1 点命运可以重掷自己的一颗骰。命运很宝贵，留给关键的战斗或开门。' },
  { id: 'take', pack: 'base', title: '拿取物品', manual: 'stats', when: (v) => tag(v) === 'take',
    text: '最多携带 4 件物品（骡子等可以增加），随从不占位置。鼠标停在牌名上可以看效果。' },
  { id: 'trophy', pack: 'base', title: '战利品兑换', manual: 'combat', when: (v) => /战利品/.test(v.decision?.prompt ?? ''),
    text: '击杀的敌人是战利品，力量 / 技巧各自累计，满 7 点换 1 点属性。属性越高越容易闯中域和内域。' },
  { id: 'middle', pack: 'base', title: '进入中域', manual: 'regions', when: (v) => myRegion(v) === 'middle',
    text: '中域的敌人强得多，沙漠会掉血。神殿可能给你护符，术士洞穴的任务完成后也能拿到护符。' },
  { id: 'portal', pack: 'base', title: '威能之门', manual: 'regions', when: (v) => hasOpt(v, /^portal$|威能之门/),
    text: '开门要掷 2 颗骰，总和不超过你选的力量或技巧才能通过，失败该属性 −1。没有护符进去了也到不了王冠。' },
  { id: 'inner', pack: 'base', title: '内域', manual: 'regions', when: (v) => myRegion(v) === 'inner',
    text: '内域每回合只走 1 格，每格都是一道考验，完成才能前进；也可以随时回头。烈焰谷需要护符。' },
  { id: 'crown', pack: 'base', title: '有人登上了谕令王冠', manual: 'goal', when: (v) => v.crownReached,
    text: '从现在起阵亡就直接出局。王冠上的人每回合施放谕令术，拖得越久越不利——尽快去王冠挑战他。' },

  // ---------- 扩展：开局介绍（启用就提示一次） ----------
  { id: 'intro_packs', pack: 'base', title: '本局启用的扩展', manual: 'goal',
    when: (v) => !!me(v)?.char && v.options.packs.some((p) => p !== 'base'),
    text: '这一局加入了下面这些扩展。遇到它们的新机制时还会再提示你，详细规则都在“📖 手册”里。',
    list: (v) => MANUAL.filter((m) => m.pack !== 'base' && v.options.packs.includes(m.pack)).map((m) => ({ title: m.title, text: m.brief })) },

  // ---------- 扩展：遇到机制时再详细说 ----------
  { id: 'fate_split', pack: 'woodland', title: '光明与黑暗命运', manual: 'woodland', when: (v) => /黑暗命运/.test(v.decision?.prompt ?? ''),
    text: '林地扩展里命运分 ☀ 光明和 ☾ 黑暗两面，哪一面多就决定你的“命运之缚”，有的效果只能花某一面的命运。' },
  { id: 'dungeon_in', pack: 'dungeon', title: '你进入了地下城', manual: 'dungeon', when: (v) => myRegion(v) === 'dungeon',
    text: '地下城是单线路径，每格抽地下城牌。越往深处越危险，尽头宝藏室有地下城领主。版图上方可以切回主版图。' },
  { id: 'city_in', pack: 'city', title: '你进入了城市', manual: 'city', when: (v) => myRegion(v) === 'city',
    text: '城市的街道是单向的，商店在支路上，可以挑着买东西。小心通缉令和监狱。' },
  { id: 'highland_in', pack: 'highland', title: '你进入了高地', manual: 'highland', when: (v) => myRegion(v) === 'highland',
    text: '高地沿一条山路通往鹰王之巢，途中有宝石和圣物。' },
  { id: 'woodland_in', pack: 'woodland', title: '你进入了林地', manual: 'woodland', when: (v) => myRegion(v) === 'woodland',
    text: '林地途中可以选择路途牌，尽头可以获得天命。注意光明 / 黑暗命运会影响很多效果。' },
  { id: 'night', pack: 'blood_moon', title: '夜晚降临', manual: 'blood_moon', when: (v) => !!v.ext.night,
    text: '夜里生物攻击 +1，狼化者必须攻击同格的人。天亮后生物攻击 −1。' },
  { id: 'werewolf', pack: 'blood_moon', title: '狼人', manual: 'blood_moon', when: (v) => typeof v.ext.werewolf === 'string',
    text: '🐺 狼人会在版图上移动。被它咬伤会变成狼化者。' },
  { id: 'fire', pack: 'firelands', title: '火域之火', manual: 'firelands', when: (v) => Object.keys((v.ext.fire as Record<string, number> | undefined) ?? {}).length > 0,
    text: '🔥 在有火的格子结束回合会失去生命。尽量别停在火上。' },
  { id: 'terrain', pack: 'firelands', title: '地形牌', manual: 'firelands', when: (v) => Object.keys((v.ext.terrain as Record<string, string> | undefined) ?? {}).length > 0,
    text: '地形牌盖住了格子，把它变成另一种地形；版图上会标出新的名字。' },
  { id: 'harbinger_fig', pack: 'harbinger', title: '先驱者出现了', manual: 'harbinger', when: (v) => typeof v.ext.harbinger === 'string',
    text: '👁 和先驱者同区域时，抽冒险牌改抽先驱者牌；停在他那一格要掷先驱者表。' },
  { id: 'omen', pack: 'harbinger', title: '预兆被弃掉了', manual: 'harbinger', when: (v) => ((v.ext.omenDiscard as string[] | undefined) ?? []).length > 0,
    text: '顶栏的预兆数量就是末日倒计时，弃光时所有人都输。新的顶部预兆会持续生效，点它看效果。' },
  { id: 'dragon_scale', pack: 'dragon', title: '龙鳞落地', manual: 'dragon', when: (v) => Object.keys((v.ext.dscales as Record<string, string> | undefined) ?? {}).length > 0,
    text: '版图上的菱形是龙鳞。停在那里可以遭遇龙鳞抽龙牌（龙王的龙鳞必须遭遇），杀死龙牌上的敌人就能收取它。' },
  { id: 'cx_denizen', pack: 'cataclysm', title: '居民格', manual: 'cataclysm', when: (v) => /拜访哪一位居民|来了一位/.test(v.decision?.prompt ?? ''),
    text: '居民格会先来一位新居民，再让你拜访格上的任意一位。居民的特质决定他会不会留下。' },
  { id: 'deep_enter', pack: 'deep_realms', title: '深渊国度的入口', manual: 'deep_realms', when: (v) => hasOpt(v, /^dr:enter$/),
    text: '这里可以进入深渊国度：进去后每回合选继续深入或逃离，陷阱避不开，深处的统治者守着宝物。' },
  { id: 'reaper_fig', pack: 'reaper', title: '死神', manual: 'reaper', when: (v) => !!v.reaper,
    text: '💀 掷出 1 的角色要移动死神；死神停在谁那里，谁就要查死神表。离它远一点。' },
];

/** 现在该显示的提示（未看过、条件满足、扩展已启用） */
export function nextTip(v: GameView, seen: Set<string>): Tip | null {
  for (const t of TIPS) {
    if (seen.has(t.id)) continue;
    if (t.pack !== 'base' && !v.options.packs.includes(t.pack)) continue;
    if (t.pack === 'reaper' && t.id === 'reaper_fig' && !v.options.variants.includes('reaper')) continue;
    if (t.when(v)) return t;
  }
  return null;
}
