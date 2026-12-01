// 阵营徽章、能力 / 效果段落前的类型图标
import type { Alignment } from '../../engine/types';

const ALIGN: Record<string, { icon: string; name: string }> = {
  good: { icon: '✦', name: '善良' },
  neutral: { icon: '⚖', name: '中立' },
  evil: { icon: '☠', name: '邪恶' },
};

/** 阵营徽章：善良金色光环、中立银色天平、邪恶暗红骷髅 */
export function AlignBadge({ a, small }: { a: Alignment | string; small?: boolean }) {
  const x = ALIGN[a] ?? { icon: '?', name: String(a) };
  return <span class={`align-badge al-${a}${small ? ' sm' : ''}`} title={`阵营：${x.name}`}><i>{x.icon}</i>{x.name}</span>;
}

/** 按关键词判断一段效果属于哪一类（顺序即优先级） */
const KINDS: [kind: string, icon: string, re: RegExp][] = [
  ['start', '⚑', /^(你)?开局|游戏开始/],
  ['spell', '✧', /法术|施放|施法/],
  ['combat', '⚔', /战斗|攻击|暗杀|击败|击杀|打败|敌人|生物/],
  ['follower', '♞', /随从|动物|坐骑/],
  ['item', '⚒', /物品|武器|盔甲|护甲|宝物|圣物/],
  ['gold', '●', /金币|购买|出售/],
  ['life', '♥', /生命|治疗/],
  ['fate', '★', /命运/],
  ['align', '☯', /阵营|善良|邪恶|中立/],
  ['move', '➶', /移动|传送|掷骰|格子|区域|版图/],
];
export function effectKind(t: string): [string, string] {
  for (const [k, ic, re] of KINDS) if (re.test(t)) return [k, ic];
  return ['misc', '◆'];
}

/** 一段效果文字：前面带类型图标 */
export function EffectLine({ t, cls }: { t: string; cls?: string }) {
  const [k, ic] = effectKind(t);
  return <p class={`fx-line fx-${k}${cls ? ' ' + cls : ''}`}><i class="fx-ic">{ic}</i><span>{t}</span></p>;
}
