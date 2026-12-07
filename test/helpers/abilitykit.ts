// 角色能力逐条测试的公用工具（test/char-abilities-*.test.ts）。
// 测试名里用（角色 id#能力下标）点名能力，覆盖率检查（test/coverage.test.ts）按这个记号核对每名角色的每条能力都有测试。
import type { Game } from '../../src/engine/game';
import type { Decision, Player } from '../../src/engine/types';
import { resolveCards } from '../../src/engine/encounter';
import { turn } from '../../src/engine/turn';
import { drive, pull, type Driven } from './cardkit';

export { hero, hooks, menuDo, startSpace, yesTo } from './charkit';
export { drive, fixDice, pull, sayNo, sayYes, choose, picks, table, packsFor, CARD, REG } from './cardkit';

type Pick = (d: Decision) => string | undefined;

/** 问过的询问里有没有问句含 text 的 */
export const asked = (r: Driven<unknown>, text: string) => r.asked.some((d) => d.prompt.includes(text));
/** 问过的询问里有没有选项值或文字含 v 的 */
export const offered = (r: Driven<unknown>, v: string) => r.asked.some((d) => d.options.some((o) => o.v === v || o.label.includes(v)));
/** 问过的询问里第一个问句含 text 的 */
export const decisionOf = (r: Driven<unknown>, text: string) => r.asked.find((d) => d.prompt.includes(text));
/** 响应来源是 src 的询问 */
export const respOf = (r: Driven<unknown>, src: string) => r.asked.find((d) => d.resp?.src === src);

/** 问句含 prompt 时选值为 v 的选项（选项里有才选） */
export const answer = (prompt: string, v: string): Pick => (d) => (d.prompt.includes(prompt) && d.options.some((o) => o.v === v) ? v : undefined);
/** 任意询问里有值为 v 的选项就选它 */
export const opt = (v: string): Pick => (d) => (d.options.some((o) => o.v === v) ? v : undefined);
/** 选项文字含 text 的就选它 */
export const label = (text: string): Pick => (d) => d.options.find((o) => o.label.includes(text))?.v;
/** 某个响应来源的询问答 v（缺省“是”） */
export const resp = (src: string, v = 'yes'): Pick => (d) => (d.resp?.src === src && d.options.some((o) => o.v === v) ? v : undefined);
/** 某个询问只答一次（之后交给其他 pick / AI） */
export function once(f: Pick): Pick {
  let done = false;
  return (d) => {
    if (done) return undefined;
    const v = f(d);
    if (v !== undefined) done = true;
    return v;
  };
}

/** 在角色所在格放上这些牌（替换原有的牌），然后遭遇格上的牌 */
export function meet(g: Game, p: Player, ids: string[], pick?: Pick) {
  g.s.spaces[p.space].cards = ids.map((id) => pull(g, id));
  return drive(g, resolveCards(g, p, { blocked: false }), pick);
}

/** 骰子按列表依次出、用完后恒为 dflt，并返回已掷的次数 */
export function countDice(g: Game, list: number[] = [], dflt = 3) {
  const q = [...list];
  const box = { n: 0 };
  g.d6 = () => {
    box.n++;
    return q.length ? q.shift()! : dflt;
  };
  return box;
}

const STOP = new Error('停在回合菜单');
/** 走到回合开始菜单（回合开始的询问交给 pick / AI），返回菜单这个询问；不往下执行 */
export function menuOf(g: Game, p: Player, pick?: Pick): Decision {
  let m: Decision | undefined;
  try {
    const r = drive(g, turn(g, p), (d) => {
      if (d.tag === 'turnMenu' && d.seat === p.seat) {
        m = d;
        throw STOP;
      }
      return pick?.(d);
    });
    if (r.thrown) throw r.thrown;
  } catch (e) {
    if (e !== STOP) throw e;
  }
  if (!m) throw new Error('没走到回合菜单');
  return m;
}

/** 生成器抛出的异常（测试里不该出现）直接抛出来 */
export function ok<T>(r: Driven<T>): Driven<T> {
  if (r.thrown) throw r.thrown;
  return r;
}
