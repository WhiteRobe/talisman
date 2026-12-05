// 每日任务：每天每档抽一个；进度按今天结算过的对局算；完成后发一次金冠币（不占对局上限），结算结果里带上新完成的任务
import { describe, expect, it } from 'vitest';
import { DAILY_POOL, dailyOf, dailyProgress } from '../src/shared/daily';
import { DAILY_CAP, dayKey, type EarnInput } from '../src/shared/coins';
import { LocalDb } from '../src/local/store';
import { creditEarn, shopState } from '../src/server/shop';

const base: EarnInput = { won: false, turns: 20, kills: 0, pvp: 0, talismans: 0, deaths: 1, alive: true, crown: false, opponents: 1, humans: 0, ai: 'adventurer', ending: 'command' };
const NOW = Date.UTC(2026, 11, 4, 4);

describe('每日任务', () => {
  it('每天三档各一个，同一天人人一样，换天会变', () => {
    const a = dailyOf('2026-12-04');
    expect(a.length).toBe(3);
    a.forEach((d, k) => expect(DAILY_POOL[k]).toContain(d));
    expect(dailyOf('2026-12-04')).toEqual(a);
    const days = new Set(Array.from({ length: 20 }, (_, i) => dailyOf(`2026-12-${String(i + 1).padStart(2, '0')}`).map((d) => d.id).join()));
    expect(days.size).toBeGreaterThan(5);
  });

  it('进度按各局相加，封顶在目标', () => {
    const win1 = DAILY_POOL[0].find((d) => d.id === 'win1')!;
    expect(dailyProgress(win1, [base, { ...base, won: true }, { ...base, won: true }])).toBe(1);
    const evil = DAILY_POOL[1].find((d) => d.id === 'win_evil')!;
    expect(dailyProgress(evil, [{ ...base, won: true, align: 'good' }])).toBe(0);
    expect(dailyProgress(evil, [{ ...base, won: true, align: 'evil' }])).toBe(1);
  });

  it('打完对局后完成的任务发一次币，不占对局上限，商店里显示进度', async () => {
    const d = new LocalDb(':memory:', 'migrations');
    const day = dayKey(NOW);
    const quests = dailyOf(day);
    // 一局什么都达成的：三档里能靠一局完成的都完成
    const all: EarnInput = { ...base, won: true, kills: 9, pvp: 3, talismans: 2, deaths: 0, crown: true, opponents: 3, ending: 'dragon_overlay', turns: 10, align: 'good', char: 'warrior' };
    const r1 = await creditEarn(d.app, 'u1', 'o:1', all, NOW);
    const one = quests.filter((q) => q.step(all) >= q.goal);
    expect((r1.daily ?? []).map((x) => x.id).sort()).toEqual(one.map((q) => q.id).sort());
    // 重复结算同一局不再发
    const again = await creditEarn(d.app, 'u1', 'o:1', all, NOW);
    expect(again.daily).toBeUndefined();
    // 第二局把需要两局的也补上
    const r2 = await creditEarn(d.app, 'u1', 'o:2', all, NOW);
    const st = await shopState(d.app, 'u1', NOW);
    for (const q of st.daily!.quests) expect(q.done, q.id).toBe(q.id.startsWith('win_') ? true : q.progress >= q.goal);
    expect([...(r1.daily ?? []), ...(r2.daily ?? [])].reduce((n, x) => n + x.reward, 0)).toBe(st.daily!.quests.filter((q) => q.done).reduce((n, q) => n + q.reward, 0));
    // 任务奖励不算进对局的每日上限
    expect(st.today).toBeLessThanOrEqual(DAILY_CAP);
    expect(st.balance).toBe(st.today + st.daily!.quests.filter((q) => q.done).reduce((n, q) => n + q.reward, 0));
  });
});
