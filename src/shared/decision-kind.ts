import type { Choice, Decision } from '../engine/types';

/**
 * 区分「可选的响应类询问」（是否发动 / 是否重掷 / 是否施放……）和必须做的主决策。
 * 在线对局的超时处理用它：响应类超时后自动选默认的不发动，主决策超时后由 AI 代选。
 *
 * 引擎以后会给 Decision 加一个统一标记（暂定 react）。有标记时以标记为准；
 * 没有时按 tag 和选项猜。切换到统一标记时只需要改这个文件。
 */

/** 默认项的选项值：不理会 / 不施放 / 接受结果 / 放弃 */
const DEFAULT_V = ['no', 'none', 'keep', 'cancel', 'skip', 'pass'];
/** 默认项的文字：不用 / 不发动 / 接受 / 放弃 / 跳过 */
const DEFAULT_LABEL = /^(不|接受|放弃|跳过|算了)/;
/** 通常是响应类询问的 tag */
const REACT_TAGS = new Set(['reroll', 'spell', 'yesno']);

type MaybeTagged = Decision & { react?: boolean };

/** 这一问的默认（不发动）选项；没有就返回 null */
export function defaultResponse(d: Decision): Choice | null {
  const byV = d.options.find((o) => DEFAULT_V.includes(o.v));
  if (byV) return byV.v;
  const byLabel = d.options.find((o) => DEFAULT_LABEL.test(o.label));
  return byLabel ? byLabel.v : null;
}

/** 是否可选的响应类询问（超时可以直接选默认项） */
export function isResponse(d: Decision): boolean {
  const flag = (d as MaybeTagged).react;
  if (flag !== undefined) return flag && defaultResponse(d) !== null;
  return REACT_TAGS.has(d.tag) && defaultResponse(d) !== null;
}
