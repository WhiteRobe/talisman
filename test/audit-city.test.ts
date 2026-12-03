// 城市逐张核对时改动的牌：数据与实现对照卡面原文
import { describe, expect, it } from 'vitest';
import { EndTurn, Game, Moved, ENGINE_VERSION, type Gen } from '../src/engine/game';
import { pray } from '../src/engine/encounter';
import { REG } from '../src/engine/registry';
import { oneStep } from '../src/engine/turn';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision } from '../src/engine/types';
import { CARD } from '../src/data';
import '../src/engine/packs';

const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));

function ready(n = 3) {
  const g = new Game({ seed: 7, options: { ...DEFAULT_OPTIONS, packs: ['base', 'city'] }, seats: seats(n), v: ENGINE_VERSION });
  for (let i = 0; i < 300 && g.s.phase !== 'play'; i++) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
    g.submit(d.seat, aiChoose(g, d));
  }
  for (const q of g.s.players) {
    q.objects = [];
    q.followers = [];
    q.spells = [];
    q.gold = 0;
  }
  return g;
}

/** 直接驱动一个效果生成器；answer 返回 undefined 时交给 AI */
function run(g: Game, gen: Gen<unknown>, answer: (d: Decision) => string | undefined = () => undefined) {
  try {
    let r = gen.next(undefined as unknown as string[]);
    while (!r.done) r = gen.next((r.value as Decision[]).map((d) => answer(d) ?? aiChoose(g, d)));
  } catch (e) {
    if (!(e instanceof EndTurn) && !(e instanceof Moved)) throw e;
  }
}

describe('城市牌核对', () => {
  it('交易日不再和基础版集市日同名', () => {
    expect(CARD.trading_day.name).toBe('交易日');
    expect(CARD.market_day.name).toBe('集市日');
  });

  it('城市巡逻队：弃掉抽到它的那一区域的牌（在外域抽到时清外域，不动城里）', () => {
    const g = ready();
    const p = g.s.players[g.s.active];
    p.space = 'o1';
    g.s.spaces.o3.cards = [g.inst('ape')];
    g.s.spaces.c2.cards = [g.inst('city_rat')];
    run(g, REG.event.city_patrol(g, p, g.inst('city_patrol'), false));
    expect(g.s.spaces.o3.cards).toHaveLength(0);
    expect(g.s.spaces.c2.cards).toHaveLength(1);
    // 在城里抽到：清城里
    p.space = 'c5';
    run(g, REG.event.city_patrol(g, p, g.inst('city_patrol'), false));
    expect(g.s.spaces.c2.cards).toHaveLength(0);
  });

  it('节日庆典：只限抽到它的那一区域', () => {
    const g = ready();
    const p = g.s.players[g.s.active];
    const q = g.s.players.find((x) => x !== p)!;
    p.space = 'c4';
    q.space = 'o5';
    run(g, REG.event.festival(g, p, g.inst('festival'), false));
    expect(oneStep(g, p)).toBe(true);
    expect(oneStep(g, q)).toBe(false);
  });

  it('征税：付不起的角色入狱，但不先交出剩下的金币', () => {
    const g = ready();
    const p = g.s.players[g.s.active];
    const q = g.s.players.find((x) => x !== p)!;
    p.align = 'evil';
    q.align = 'good';
    q.gold = 1;
    q.space = 'o5';
    g.d6 = () => 1; // 1–2：所有善良角色
    run(g, REG.event.taxation(g, p, g.inst('taxation'), false));
    expect(q.space).toBe('c30');
    expect(q.gold).toBe(1);
  });

  it('交易日：只有与抽到者同一区域的角色可以买', () => {
    const g = ready();
    const p = g.s.players[g.s.active];
    const [q, r] = g.s.players.filter((x) => x !== p);
    p.space = 'c4';
    q.space = 'c8';
    r.space = 'o5';
    for (const x of [p, q, r]) x.gold = 6;
    const asked: number[] = [];
    run(g, REG.event.trading_day(g, p, g.inst('trading_day'), false), (d) => {
      if (d.prompt.startsWith('交易日')) asked.push(d.seat);
      return d.prompt.startsWith('交易日') ? 'none' : undefined;
    });
    expect(asked.sort()).toEqual([p.seat, q.seat].sort());
  });

  it('永满钱袋是普通物品：魔法物品失效时照样给 1 金币', () => {
    const g = ready();
    const p = g.s.players[g.s.active];
    p.objects = [g.inst('everfull_purse')];
    p.gold = 0;
    g.s.ext.deadMagic = g.s.round + 5;
    const h = REG.hooks.find((x) => x.turnStart && x.turnMenu && x.moveOverride && x.fightResult)!;
    run(g, h.turnStart!(g, p));
    expect(p.gold).toBe(1);
  });

  it('煽动家：真正祈祷时抛弃（礼拜堂、大神殿），不祈祷不抛弃', () => {
    const g = ready();
    const p = g.s.players[g.s.active];
    p.space = 'c2';
    p.followers = [g.inst('demagogue')];
    // 走进礼拜堂这类格子但不祈祷：不再因为“拜访格子”而丢掉
    for (const h of REG.hooks) if (h.spaceVisit) run(g, h.spaceVisit(g, p, 'chapel'));
    expect(p.followers.map((f) => f.id)).toEqual(['demagogue']);
    run(g, pray(g, p, 'chapel'));
    expect(p.followers).toHaveLength(0);
    // 大神殿掷骰祈祷同样要抛弃
    p.space = 'c29';
    p.followers = [g.inst('demagogue')];
    p.gold = 1;
    run(g, REG.space.high_temple(g, p, 'high_temple'), (d) => (d.prompt.startsWith('大神殿') ? '1' : undefined));
    expect(p.followers.some((f) => f.id === 'demagogue')).toBe(false);
  });

  it('巫师棋：可以从任意区域召人（王冠和监狱除外）', () => {
    const g = ready();
    const p = g.s.players[g.s.active];
    const [q, r] = g.s.players.filter((x) => x !== p);
    p.space = 'c3';
    q.space = 'i2';
    r.space = 'c30';
    let opts: string[] = [];
    run(g, REG.place.wizards_chess(g, p, g.inst('wizards_chess')), (d) => {
      if (d.prompt.startsWith('巫师棋')) {
        opts = d.options.map((o) => o.v);
        return 'none';
      }
      return undefined;
    });
    expect(opts).toContain(String(q.seat));
    expect(opts).not.toContain(String(r.seat));
  });

  it('当铺不是商店：折扣日不减价，作弊秤照常少付 1', () => {
    const g = ready();
    const p = g.s.players[g.s.active];
    const shop = g.inst('pawnshop');
    shop.on = [g.inst('p_sword')];
    g.s.ext.discountDay = g.s.round + 2;
    p.gold = 5;
    let label = '';
    run(g, REG.place.pawnshop(g, p, shop), (d) => {
      label ||= d.options.find((o) => o.v.startsWith('buy:'))?.label ?? '';
      return 'done';
    });
    expect(label).toContain('2 金币');
    p.objects = [g.inst('crooked_scales')];
    label = '';
    run(g, REG.place.pawnshop(g, p, shop), (d) => {
      label ||= d.options.find((o) => o.v.startsWith('buy:'))?.label ?? '';
      return 'done';
    });
    expect(label).toContain('1 金币');
  });
});
