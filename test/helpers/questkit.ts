// 术士任务卡：接下任务（还不满足时不完成），再把条件凑齐，检查任务完成、被术士传送回洞穴并拿到奖励。
import { expect } from 'vitest';
import type { Game } from '../../src/engine/game';
import type { Player, Quest } from '../../src/engine/types';
import { acceptQuest, questCheck } from '../../src/engine/encounter';
import { census, drive, expectConserved, expectSane, fixDice, pull, table } from './cardkit';

export interface QuestRun {
  g: Game;
  p: Player;
  /** 凑齐条件前后的状态快照里关心的数值 */
  before: { gold: number; fate: number; lives: number; str: number; craft: number };
}

/**
 * 接下任务 id → 断言还没完成 → prime 凑齐条件 → 检查任务 → 断言完成（被传送到术士洞穴、拿到护符、回合结束）。
 * prime 可以返回 false 表示“接下后立即完成”的任务（失去 2 回合）
 */
export function questRun(id: string, prime: (g: Game, p: Player, q: Quest) => void, opts: { packs: string[]; dice?: number[]; pre?: (g: Game, p: Player) => void; instant?: boolean }): QuestRun {
  const g = table(opts.packs, { variants: ['quests'] });
  const p = g.s.players[0];
  p.fate = 0;
  p.gold = 0;
  if (opts.dice) fixDice(g, opts.dice);
  opts.pre?.(g, p);
  g.s.quests = g.s.quests.filter((x) => x !== id);
  const r1 = drive(g, acceptQuest(g, p, id));
  if (r1.thrown) throw r1.thrown;
  if (!opts.instant) {
    expect(r1.stop, '接下任务时条件还不满足，不该完成').toBeUndefined();
    expect(p.quest, '接下了任务').not.toBeNull();
    prime(g, p, p.quest!);
  }
  const t0 = census(g.s);
  const before = { gold: p.gold, fate: p.fate, lives: p.lives, str: p.str, craft: p.craft };
  const r2 = opts.instant ? r1 : drive(g, questCheck(g, p));
  if (r2.thrown) throw r2.thrown;
  expect(p.quest, '任务完成后清空').toBeNull();
  expect(p.space, '完成后被传送回术士洞穴').toBe('m8');
  expect(p.objects.some((o) => o.id === 'talisman_card'), '拿到护符').toBe(true);
  expect(r2.stop?.constructor.name, '完成任务后回合结束').toBe('EndTurn');
  // 护符从护符牌堆拿，其余牌守恒
  const t1 = census(g.s);
  expectConserved({ ...t0, talisman: 0 }, { ...t1, talisman: 0 }, id);
  expectSane(g, id);
  return { g, p, before };
}

export { pull };
