// 角色测试的公用工具：让 0 号座位以某个角色登场（经引擎的 startCharacter，触发起始物品、起点改选等），以及调用回合菜单的扩展选项
import { expect } from 'vitest';
import type { Game, Gen } from '../../src/engine/game';
import type { Decision, Player } from '../../src/engine/types';
import { CATACLYSM_FROM_BASE } from '../../src/data';
import { CHARACTER, REG, drive, packsFor, table } from './cardkit';

export function hero(id: string, opts: { packs?: string[]; pick?: (d: Decision) => string | undefined; dice?: number[]; before?: (g: Game, p: Player) => void } = {}) {
  const c = CHARACTER[id];
  const g = table(opts.packs ?? packsFor(c.pack));
  const p = g.s.players[0];
  p.char = null;
  if (opts.dice) {
    const q = [...opts.dice];
    g.d6 = () => (q.length ? q.shift()! : 3);
  }
  opts.before?.(g, p);
  const r = drive(g, g.startCharacter(p, id), opts.pick);
  if (r.thrown) throw r.thrown;
  g.s.active = 0;
  p.cast = 0;
  p.castMax = p.spells.length;
  return { g, p, c, q: g.s.players[1] };
}

/** 起始格（大灾变版图上换成同名格） */
export const startSpace = (g: Game, start: string) => (g.s.options.packs.includes('cataclysm') ? CATACLYSM_FROM_BASE[start] ?? start : start);

/** 回合开始菜单里扩展的选项：按文字找到并执行 */
export function menuDo(g: Game, p: Player, match: string, pick?: (d: Decision) => string | undefined) {
  const opts = REG.hooks.flatMap((h) => h.turnMenu?.(g, p) ?? []);
  const o = opts.find((x) => x.label.includes(match) || x.v === match);
  expect(o, `回合菜单里有“${match}”`).toBeDefined();
  for (const h of REG.hooks) {
    if (!h.turnAction) continue;
    const r = drive(g, h.turnAction(g, p, o!.v), pick);
    if (r.thrown) throw r.thrown;
    if (r.value !== false) return r;
  }
  throw new Error(`没有钩子处理 ${o!.v}`);
}

/** 依次跑所有扩展的某个钩子（只认生成器类钩子） */
export function hooks(g: Game, name: 'turnStart' | 'turnEnd' | 'charStart', p: Player, pick?: (d: Decision) => string | undefined) {
  const asked: Decision[] = [];
  for (const h of REG.hooks) {
    const f = h[name] as ((g: Game, p: Player) => Gen) | undefined;
    if (!f) continue;
    const r = drive(g, f(g, p), pick);
    if (r.thrown) throw r.thrown;
    asked.push(...r.asked);
  }
  return asked;
}

/** 问句里含 text 的是非题答“是” */
export const yesTo = (text: string) => (d: Decision) => (d.prompt.includes(text) && d.options.some((o) => o.v === 'yes') ? 'yes' : undefined);
