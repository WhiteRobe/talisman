import type { Choice, Decision } from '../engine/types';

/**
 * 区分「可选的响应类询问」（是否发动 / 是否重掷 / 是否施放……）和必须做的主决策。
 * 在线对局的超时处理用它：响应类超时后自动选默认的不发动，主决策超时后由 AI 代选。
 * 以引擎打的 resp 标记为准（resp.def 是不发动的选项）；回放时标记由引擎重新算出，旧存档同样有。
 */

/** 这一问的默认（不发动）选项；不是响应类询问就返回 null */
export function defaultResponse(d: Decision): Choice | null {
  return d.resp && d.options.some((o) => o.v === d.resp!.def) ? d.resp.def : null;
}

/** 是否可选的响应类询问（超时可以直接选默认项） */
export function isResponse(d: Decision): boolean {
  return defaultResponse(d) !== null;
}
