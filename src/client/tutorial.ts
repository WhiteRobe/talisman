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
  /** 触屏（没有鼠标悬停）上换用的说法 */
  touch?: string;
  /** 手机竖屏（角色在上方横排、日志在右边抽屉）上换用的说法，优先于 touch */
  phone?: string;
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
  // 选角色时铺满屏幕的翻牌界面会盖住引导卡，所以选角色的提示直接写在翻牌界面的副标题里（CharPick）
  { id: 'welcome', pack: 'base', title: '欢迎来到圣符国度', manual: 'goal', when: (v) => !!me(v)?.char,
    text: brief('goal') + '每个人的状态显示在版图旁边，右边是发生过的事，要你做选择时，选项会出现在版图下方。规则忘了就点右下角 ⚙ 里的“📖 手册”。',
    phone: brief('goal') + '每个人的状态在最上面一排，发生过的事在右边的“日志”抽屉里，要你做选择时，选项会出现在下方。规则忘了就点右下角 ⚙ 里的“📖 手册”。' },
  // ---------- 扩展：开局介绍（启用就提示一次；紧跟在欢迎之后，趁还没开打先看完，免得 AI 行动时挡住版图） ----------
  { id: 'intro_packs', pack: 'base', title: '这一局加了这些扩展', manual: 'goal',
    when: (v) => !!me(v)?.char && v.options.packs.some((p) => p !== 'base'),
    text: '下面是每个扩展的一句话介绍。真碰上它们的新玩法时，我还会再提醒你；想细看就点“📖 详细”。',
    list: (v) => MANUAL.filter((m) => m.pack !== 'base' && v.options.packs.includes(m.pack)).map((m) => ({ title: m.title, text: m.brief })) },
  // ---------- 基础：回合里碰到的各种情况 ----------
  { id: 'turn', pack: 'base', title: '轮到你了', manual: 'turn', when: (v) => tag(v) === 'turnMenu',
    text: '一般直接点“掷骰移动”。如果你有能在回合开始用的法术或物品，也会出现在这里。' },
  { id: 'move', pack: 'base', title: '选个地方停下', manual: 'turn', when: (v) => tag(v) === 'move',
    text: '发光的格子都能去，直接点它就行。鼠标放在格子上，能看到格子上写了什么、放着哪些牌。',
    touch: '发光的格子都能去，直接点它就行。长按格子，能看到格子上写了什么、放着哪些牌。' },
  { id: 'fight', pack: 'base', title: '要开打了', manual: 'combat', when: (v) => tag(v) === 'fight' || /战斗|对决/.test(v.decision?.prompt ?? ''),
    text: brief('combat') + '输了失去 1 条生命，平手不失去生命，但输了或平手这回合都会直接结束。觉得打不过，看看有没有“回避”的选项。' },
  { id: 'reroll', pack: 'base', title: '不满意可以重掷', manual: 'combat', when: (v) => tag(v) === 'reroll' || hasOpt(v, /重掷/),
    text: '花 1 点命运，就能把自己的骰子重掷一次。命运不多，留到关键时刻再用。' },
  { id: 'take', pack: 'base', title: '拿物品', manual: 'stats', when: (v) => tag(v) === 'take',
    text: '身上最多带 4 件物品（有骡子能多带），随从不占位置。鼠标放到名字上能看它有什么用。',
    touch: '身上最多带 4 件物品（有骡子能多带），随从不占位置。点一下牌就能看它有什么用。' },
  { id: 'trophy', pack: 'base', title: '战利品换属性', manual: 'combat', when: (v) => /战利品/.test(v.decision?.prompt ?? ''),
    text: '打死的敌人不会扔掉，留在你面前当战利品。普通敌人看力量，灵体看智力，分开攒：力量加起来够 7 点，就能交掉这些敌人换 1 点力量；灵体的智力够 7 点换 1 点智力。多出来的不找零，所以可以先攒着，凑得刚好再换。' },
  { id: 'middle', pack: 'base', title: '你到了中域', manual: 'regions', when: (v) => myRegion(v) === 'middle',
    text: '这里的敌人比外域强得多，沙漠会让你失去生命。想拿护符，可以去神殿碰碰运气，或者去术士洞穴接任务。' },
  { id: 'portal', pack: 'base', title: '威能之门', manual: 'regions', when: (v) => hasOpt(v, /^portal$|威能之门/),
    text: '选力量或智力，掷 2 颗骰，加起来不超过你选的那项就能进去；失败的话，选的那项 −1。没有护符的话，进去了也走不到王冠。' },
  { id: 'inner', pack: 'base', title: '你进了内域', manual: 'regions', when: (v) => myRegion(v) === 'inner',
    text: '这里每回合只能走 1 格，每格都是一道难关，过了才能往前，也可以随时往回走。最后的烈焰谷要有护符才能进。' },
  { id: 'crown', pack: 'base', title: '有人登上了王冠！', manual: 'goal', when: (v) => v.crownReached,
    text: '从现在开始，死了就直接出局。王冠上的人每回合都能让大家失去生命，拖得越久越吃亏，赶紧去王冠找他算账。' },

  // ---------- 扩展：遇到机制时再详细说 ----------
  { id: 'fate_split', pack: 'woodland', title: '光明命运和黑暗命运', manual: 'woodland', when: (v) => /黑暗命运/.test(v.decision?.prompt ?? ''),
    text: '这个扩展里命运分成 ☀ 光明和 ☾ 黑暗两种，哪种多你就偏向哪边。有些效果只能花其中一种，所以分配时想想你打算怎么玩。' },
  { id: 'dungeon_in', pack: 'dungeon', title: '你进了地下城', manual: 'dungeon', when: (v) => myRegion(v) === 'dungeon',
    text: '这里只有一条路，每走一格抽一张地下城牌，越往里越危险。最里面的宝藏室有地下城领主。想看外面，点版图左边的书签“全景”或“主版图”。' },
  { id: 'city_in', pack: 'city', title: '你进了城市', manual: 'city', when: (v) => myRegion(v) === 'city',
    text: '街道只能顺着箭头走，路边的商店可以进去挑着买。打败通缉犯能领赏金，小心别把自己弄进监狱。' },
  { id: 'highland_in', pack: 'highland', title: '你上了高地', manual: 'highland', when: (v) => myRegion(v) === 'highland',
    text: '一条山路通到山顶的鹰王巢，路上能捡宝石。打赢鹰王能拿到很强的圣物。' },
  { id: 'woodland_in', pack: 'woodland', title: '你进了林地', manual: 'woodland', when: (v) => myRegion(v) === 'woodland',
    text: '路上可以挑选“路途”牌，走到尽头能得到一张“天命”，它会改变你的角色。' },
  { id: 'night', pack: 'blood_moon', title: '天黑了', manual: 'blood_moon', when: (v) => !!v.ext.night,
    text: '晚上敌人的攻击点数 +1，狼化的人必须攻击同一格的人。白天敌人的攻击点数 −1。' },
  { id: 'werewolf', pack: 'blood_moon', title: '狼人出现了', manual: 'blood_moon', when: (v) => typeof v.ext.werewolf === 'string',
    text: '🐺 狼人会在版图上到处跑。被它咬到，你可能会变成狼。' },
  { id: 'fire', pack: 'firelands', title: '着火了', manual: 'firelands', when: (v) => Object.keys((v.ext.fire as Record<string, number> | undefined) ?? {}).length > 0,
    text: '🔥 回合结束时还站在着火的格子上会失去生命，尽量别停在火上。' },
  { id: 'terrain', pack: 'firelands', title: '地形变了', manual: 'firelands', when: (v) => Object.keys((v.ext.terrain as Record<string, string> | undefined) ?? {}).length > 0,
    text: '有格子被地形牌盖住，变成了另一种地形，版图上标着新名字。停上去时按新地形算。' },
  { id: 'harbinger_fig', pack: 'harbinger', title: '先驱者来了', manual: 'harbinger', when: (v) => typeof v.ext.harbinger === 'string',
    text: '👁 和先驱者在同一区域时，你抽的牌会换成更凶的先驱者牌；停在他那一格还要掷骰查表。离他远点。' },
  { id: 'omen', pack: 'harbinger', title: '预兆少了一张', manual: 'harbinger', when: (v) => ((v.ext.omenDiscard as string[] | undefined) ?? []).length > 0,
    text: '右栏“🧭 局势”里的预兆数就是末日倒计时，弃光了所有人一起输。最上面那张预兆一直生效，点它能看效果。' },
  { id: 'dragon_scale', pack: 'dragon', title: '版图上有龙鳞了', manual: 'dragon', when: (v) => Object.keys((v.ext.dscales as Record<string, string> | undefined) ?? {}).length > 0,
    text: '菱形标记就是龙鳞。停在那里可以去碰它，会抽到一张那条龙的牌（龙王的龙鳞必须碰）。打死牌上的敌人，龙鳞就归你。' },
  { id: 'cx_denizen', pack: 'cataclysm', title: '居民格', manual: 'cataclysm', when: (v) => /拜访哪一位居民|来了一位/.test(v.decision?.prompt ?? ''),
    text: '到这种格子时，会先来一位新居民，然后你挑一位拜访。居民会不会留下，看他牌上写的。' },
  { id: 'deep_enter', pack: 'deep_realms', title: '这里能下到深渊国度', manual: 'deep_realms', when: (v) => tag(v) === 'move' && !!v.decision?.spaces?.some((x) => /^x\d$/.test(x)),
    text: '城市和地下城中间亮起的格子就是深渊国度，走进去就停下。之后每回合选继续往深处走还是逃出去。陷阱躲不掉，最深处的统治者守着宝物。' },
  { id: 'reaper_fig', pack: 'reaper', title: '死神在游荡', manual: 'reaper', when: (v) => !!v.reaper,
    text: '💀 谁移动时掷出 1，谁就要移动死神；死神停在谁那里，谁就要掷骰查死神表，最坏会直接死掉。离它远点。' },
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
