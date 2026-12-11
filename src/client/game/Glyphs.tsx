// 阵营徽章、能力 / 效果段落前的类型图标
import type { Alignment } from '../../engine/types';
import { ALIGN_ICON, Icon } from '../icons';
import { TermTip, termify } from '../ui/Terms';
import { TERM_BY_WORD } from '../terms';

const ALIGN: Record<string, { icon: string; name: string }> = {
  good: { icon: '✦', name: '善良' },
  neutral: { icon: '⚖', name: '中立' },
  evil: { icon: '☠', name: '邪恶' },
};

/** 阵营徽章：善良金色光环、中立银色天平、邪恶暗红骷髅 */
export function AlignBadge({ a, small }: { a: Alignment | string; small?: boolean }) {
  const x = ALIGN[a] ?? { icon: '?', name: String(a) };
  const body = <><i><Icon name={ALIGN_ICON[a] ?? 'neutral'} /></i>{x.name}</>;
  const cls = `align-badge al-${a}${small ? ' sm' : ''}`;
  // 和卡面上的术语一样：悬停 / 点一下看阵营说明（手机上是贴底的说明卡）
  const t = TERM_BY_WORD.get(x.name);
  return t ? <TermTip term={t} cls={cls}>{body}</TermTip> : <span class={cls} title={`阵营：${x.name}`}>{body}</span>;
}

/** 按关键词判断一段效果属于哪一类（顺序即优先级）；第二项是图标名（../icons） */
const KINDS: [kind: string, icon: string, re: RegExp][] = [
  ['start', 'turn', /^(你)?开局|游戏开始/],
  ['spell', 'spell', /法术|施放|施法/],
  ['combat', 'fight', /战斗|攻击|暗杀|击败|击杀|打败|敌人|生物/],
  ['follower', 'follower', /随从|动物|坐骑/],
  ['item', 'object', /物品|武器|盔甲|护甲|宝物|圣物/],
  ['gold', 'gold', /金币|购买|出售/],
  ['life', 'life', /生命|治疗/],
  ['fate', 'fate', /命运/],
  ['align', 'neutral', /阵营|善良|邪恶|中立/],
  ['move', 'move', /移动|传送|掷骰|格子|区域|版图/],
];
export function effectKind(t: string): [string, string] {
  for (const [k, ic, re] of KINDS) if (re.test(t)) return [k, ic];
  return ['misc', 'misc'];
}

/** 一段效果文字：前面带类型图标 */
/** seen：同一张牌的几行文字共用，术语只标第一次（见 ui/Terms） */
export function EffectLine({ t, cls, seen }: { t: string; cls?: string; seen?: Set<string> }) {
  const [k, ic] = effectKind(t);
  return <p class={`fx-line fx-${k}${cls ? ' ' + cls : ''}`}><i class="fx-ic"><Icon name={ic} /></i><span>{termify(t, seen)}</span></p>;
}
