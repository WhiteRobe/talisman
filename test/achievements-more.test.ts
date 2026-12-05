// 第二批成就与奖励：检测、计数器校验、新奖励类别（落地特效、行动光环）的装备与座位外观、旧数据兼容、引擎里的统计项
import { describe, expect, it } from 'vitest';
import type { GameView } from '../src/engine/view';
import type { LogEntry, SeatTally } from '../src/engine/types';
import { DEFAULT_OPTIONS } from '../src/engine/types';
import { blankTally } from '../src/engine/tally';
import { EndTurn, Game, ENGINE_VERSION, castSpell, type Gen } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { ACH, ACHIEVEMENTS, BASE_CHARS, CATEGORY_ZH, COUNTERS, PER_GAME_MAX, progressUnlocks, sanitizeReport, type AchReport } from '../src/shared/achievements';
import {
  DEFAULT_EQUIP, KINDS, KIND_ZH, POINT_TIERS, REWARD, REWARDS, SLOT_KINDS, applyEquip, cleanLook, normalizeEquip, publicLook, sourceText, unlockedRewards,
} from '../src/shared/rewards';
import { blankTrack, detectSeat } from '../src/client/achievements/detect';
import { LocalDb } from '../src/local/store';
import { applyReport } from '../src/server/achievements';
import { myCosmetics, saveCosmetics, seatLookOf } from '../src/server/cosmetics';

function player(seat: number, o: Record<string, unknown> = {}) {
  return { seat, name: `玩家${seat}`, char: 'warrior', align: 'neutral', used: ['warrior'], space: 'o0', out: false, toad: 0, gold: 3, objects: [], followers: [], spells: [], spellCount: 0, ...o };
}

function view(o: { players?: ReturnType<typeof player>[]; tally?: Partial<SeatTally>[]; phase?: string; winner?: number | null; ending?: string; ext?: Record<string, unknown> } = {}): GameView {
  return {
    phase: o.phase ?? 'play',
    players: o.players ?? [player(0), player(1)],
    tally: (o.tally ?? []).map((t) => ({ ...blankTally(), ...t })),
    winner: o.winner,
    ending: o.ending ?? 'command',
    ext: o.ext ?? {},
    log: [],
  } as unknown as GameView;
}

const ids = (r: AchReport) => r.unlocks.map((u) => u.id).sort();
const det = (v: GameView, log: LogEntry[] = [], seat = 0) => ids(detectSeat(blankTrack(), v, seat, log, 'o:x'));

const NEW_IDS = [
  'first_spell', 'first_buy', 'first_quest', 'pvp_3', 'big_hit_20', 'psy_win_5', 'no_hurt_crown', 'quick_crown', 'psy_only_win', 'fate_free_win', 'casts_10', 'fate_10',
  'spells_4', 'str_craft_10', 'shop_5', 'gold_15', 'wonchars_4', 'wonchars_base', 'slay_dark_lord', 'bounty_3', 'slay_eagle_king', 'destiny_3', 'deep_ruler', 'deep_both',
  'scales_3', 'dragon_tower', 'one_talisman', 'magic_lamp', 'werewolf', 'nether_hunt', 'pandora', 'ice_queen_hit', 'demon_lord_hit', 'endings_10', 'extra_turn', 'petrified',
  'poor_win', 'light_win', 'align_3', 'long_game', 'games_200', 'wins_50', 'kills_500', 'casts_50', 'casts_200', 'pvp_25', 'quests_10', 'talismans_20',
];

describe('第二批成就：定义', () => {
  it('48 个新成就都在，分类、计数器、奖励都对得上', () => {
    expect(NEW_IDS.length).toBe(48);
    for (const id of NEW_IDS) expect(ACH[id], id).toBeTruthy();
    for (const a of ACHIEVEMENTS) {
      expect(CATEGORY_ZH[a.cat], a.id).toBeTruthy();
      if (a.counter) expect(COUNTERS[a.counter], a.id).toBeTruthy();
      for (const r of a.reward ?? []) expect(REWARD[r], `${a.id} → ${r}`).toBeTruthy();
    }
    // 技巧是新分类；扩展包都有自己的成就
    expect(ACHIEVEMENTS.filter((a) => a.cat === 'skill').length).toBeGreaterThanOrEqual(8);
    // 每件奖励只挂在一个地方（一个成就或一个档位）
    const seen = new Map<string, string>();
    for (const a of ACHIEVEMENTS) for (const r of a.reward ?? []) {
      expect(seen.has(r), `${r} 同时挂在 ${seen.get(r)} 和 ${a.id}`).toBe(false);
      seen.set(r, a.id);
    }
    for (const t of POINT_TIERS) for (const r of t.rewards) expect(seen.has(r), r).toBe(false);
  });

  it('多级累计：进度够了逐级解锁', () => {
    expect(progressUnlocks({ casts: 60 })).toContain('casts_50');
    expect(progressUnlocks({ casts: 60 })).not.toContain('casts_200');
    expect(progressUnlocks({ wonchars: 4, wonchars_base: BASE_CHARS.length }).sort()).toEqual(['wonchars_4', 'wonchars_base']);
    expect(progressUnlocks({ kills: 500 })).toEqual(expect.arrayContaining(['kills_25', 'kills_100', 'kills_500']));
    expect(progressUnlocks({ endings: 10 })).toEqual(expect.arrayContaining(['endings_5', 'endings_10']));
  });

  it('上报校验：新计数器按单局上限截断；集章只收认识的角色，基础版集章只收基础版角色', () => {
    const r = sanitizeReport({
      progress: [
        { counter: 'casts', event: 'o:a:0', amount: 9999 },
        { counter: 'psywins', event: 'o:a:0', amount: 4 },
        { counter: 'quests', event: 'o:a:0', amount: 999 },
        { counter: 'wonchars', event: 'warrior', amount: 3 },
        { counter: 'wonchars', event: 'nobody', amount: 1 },
        { counter: 'wonchars_base', event: 'warrior', amount: 1 },
        { counter: 'wonchars_base', event: 'knight', amount: 1 },
      ],
    }, 1);
    expect(r).toEqual({
      unlocks: [],
      progress: [
        { counter: 'casts', event: 'o:a:0', amount: PER_GAME_MAX.casts },
        { counter: 'psywins', event: 'o:a:0', amount: 4 },
        { counter: 'quests', event: 'o:a:0', amount: PER_GAME_MAX.quests },
        { counter: 'wonchars', event: 'warrior', amount: 1 },
        { counter: 'wonchars_base', event: 'warrior', amount: 1 },
      ],
    });
    // 累计类成就不收客户端的解锁
    expect(sanitizeReport({ unlocks: [{ id: 'casts_200', at: 1 }, { id: 'pandora', at: 1 }] }, 5)).toEqual({ unlocks: [{ id: 'pandora', at: 1 }], progress: [] });
  });
});

describe('第二批成就：检测', () => {
  it('对局统计：灵能战斗、法术、命运、商店、任务、属性、金币、回合', () => {
    const v = view({ tally: [{ wins: 6, psyWins: 5, pvpWins: 3, casts: 10, fateSpent: 10, bought: 5, quests: 1, maxStr: 10, maxCraft: 10, maxGold: 15, turns: 60, best: { total: 20, vs: '龙', them: 9, round: 3, result: 'win' } }] });
    expect(det(v)).toEqual(expect.arrayContaining(['pvp_3', 'big_hit_20', 'psy_win_5', 'first_spell', 'casts_10', 'fate_10', 'first_buy', 'shop_5', 'first_quest', 'str_craft_10', 'gold_15', 'long_game']));
    const r = detectSeat(blankTrack(), v, 0, [], 'o:x');
    for (const [c, n] of [['casts', 10], ['psywins', 5], ['pvp', 3], ['quests', 1]] as const) expect(r.progress).toContainEqual({ counter: c, event: 'o:x:0', amount: n });
    // 差一点的都不算
    const low = view({ tally: [{ psyWins: 4, pvpWins: 2, casts: 9, fateSpent: 9, bought: 4, maxStr: 10, maxCraft: 9, maxGold: 14, turns: 59, best: { total: 19, vs: '龙', them: 9, round: 3, result: 'win' } }] });
    expect(det(low)).not.toEqual(expect.arrayContaining(['pvp_3']));
    for (const id of ['pvp_3', 'big_hit_20', 'psy_win_5', 'casts_10', 'fate_10', 'shop_5', 'str_craft_10', 'gold_15', 'long_game']) expect(det(low), id).not.toContain(id);
  });

  it('手上的东西：法术（别人只看得到张数）、天命、龙鳞、冥界猎物、神灯、唯一护符、通缉令赏金', () => {
    const v = view({
      players: [player(0, { spells: [], spellCount: 4, destinies: ['a', 'b', 'c'], tokens: { scale_varthrax: 2, scale_cadorus: 1, nether: 4 }, objects: [{ uid: 1, id: 'magic_lamp' }, { uid: 2, id: 'ct_x' }] }), player(1)],
      ext: { oneTalisman: 'ct_x', bounty0: 3 },
    });
    expect(det(v)).toEqual(expect.arrayContaining(['spells_4', 'destiny_3', 'scales_3', 'nether_hunt', 'magic_lamp', 'one_talisman', 'bounty_3']));
    // 别的座位什么都没有；唯一护符不是这张就不算
    expect(det(v, [], 1)).toEqual([]);
    expect(det(view({ players: [player(0, { objects: [{ uid: 2, id: 'ct_y' }] })], ext: { oneTalisman: 'ct_x', bounty0: 2 } }))).toEqual([]);
  });

  it('日志节点：黑暗领主、龙之塔、狼化、潘多拉、石化、冰雪女王、恶魔领主、多拿一个回合、鹰王、深渊统治者', () => {
    const L = (t: string, o: Partial<LogEntry> = {}): LogEntry => ({ t, kind: 'warn', seat: 0, ...o });
    const log = [
      L('黑暗领主倒下了……但黑暗永不消亡'), L('玩家0 登上了龙之塔顶的谕令王冠'), L('玩家0 变成了狼化者！'), L('玩家0 打开了潘多拉魔盒，封住了谕令王冠（3 张冥界牌）'),
      L('玩家0 被美杜莎石化，失去接下来 2 个回合'), L('冰雪女王失去 1 条生命（还剩 2 条）'), L('恶魔领主失去 1 条生命，还剩 3 条'), L('玩家0 这回合结束后再来一个回合'),
      L('玩家0 击败了鹰王', { kind: 'fight', fight: { psychic: false, result: 'win', a: { name: '玩家0', base: 8, roll: [5], total: 13 }, b: { name: '鹰王', base: 8, roll: [2], total: 10 } } }),
      L('玩家0 击败鼠后后传送到了城市北侧小巷', { kind: 'move', space: 'c1' }),
    ];
    expect(det(view(), log)).toEqual(expect.arrayContaining(['slay_dark_lord', 'dragon_tower', 'werewolf', 'pandora', 'petrified', 'ice_queen_hit', 'demon_lord_hit', 'extra_turn', 'slay_eagle_king', 'deep_ruler']));
    expect(det(view(), log)).not.toContain('deep_both');
    // 别人的日志不算；输给鹰王不算
    expect(det(view(), log, 1)).toEqual([]);
    expect(det(view(), [L('玩家0 被鹰王击败', { kind: 'fight', fight: { psychic: false, result: 'lose', a: { name: '玩家0', base: 8, roll: [1], total: 9 }, b: { name: '鹰王', base: 8, roll: [6], total: 14 } } })])).toEqual([]);
    // 两个统治者分两批打倒也算（检测状态跨批次保留）
    const t = blankTrack();
    detectSeat(t, view(), 0, [L('玩家0 击败鼠后后传送到了城市北侧小巷', { kind: 'move' })], 'o:x');
    expect(ids(detectSeat(t, view(), 0, [L('玩家0 击败亡灵领主后传送到了旧墓园', { kind: 'move' })], 'o:x'))).toContain('deep_both');
  });

  it('墙头草：当过的三种阵营（现在的、用过的角色原本的、日志里换过的）', () => {
    const t = blankTrack();
    // 战士原本中立，换成善良，再换成邪恶
    expect(ids(detectSeat(t, view({ players: [player(0, { align: 'good' })] }), 0, [{ t: '玩家0 变成善良阵营', kind: 'warn', seat: 0 }], 'o:x'))).not.toContain('align_3');
    expect(ids(detectSeat(t, view({ players: [player(0, { align: 'evil' })] }), 0, [{ t: '玩家0 变成邪恶阵营', kind: 'warn', seat: 0 }], 'o:x'))).toContain('align_3');
  });

  it('登上王冠：毫发无伤看失去的生命（旧存档没有这一项不算），疾风看自己的回合数', () => {
    const crown: LogEntry[] = [{ t: '玩家0 走到了谕令王冠', kind: 'move', seat: 0, space: 'crown' }];
    expect(det(view({ tally: [{ turns: 15, hurt: 0 }] }), crown)).toEqual(['first_crown', 'no_hurt_crown', 'quick_crown']);
    expect(det(view({ tally: [{ turns: 16, hurt: 1 }] }), crown)).toEqual(['first_crown']);
    expect(det(view({ tally: [{ turns: 10, hurt: 0, deaths: 1 }] }), crown)).toEqual(['first_crown', 'quick_crown']);
    // 旧存档的统计：没有 hurt
    const old = { ...blankTally(), turns: 20 } as Partial<SeatTally>;
    delete old.hurt;
    const v = view();
    v.tally = [old as SeatTally];
    expect(det(v, crown)).toEqual(['first_crown']);
    // 没到王冠就什么都没有
    expect(det(view({ tally: [{ turns: 3, hurt: 0 }] }))).toEqual([]);
  });

  it('赢下一局时：只靠灵能战斗、不花命运、身无分文、轻装上阵；集章计数', () => {
    const win = (t: Partial<SeatTally>, p: Record<string, unknown> = {}) => detectSeat(blankTrack(), view({ phase: 'over', winner: 0, players: [player(0, p), player(1)], tally: [t] }), 0, [], 'o:x');
    const a = win({ wins: 3, psyWins: 3, fateSpent: 1 }, { gold: 0, objects: [{ uid: 1, id: 'sword' }], followers: [] });
    expect(ids(a)).toEqual(expect.arrayContaining(['psy_only_win', 'poor_win', 'light_win']));
    expect(ids(a)).not.toContain('fate_free_win');
    expect(a.progress).toContainEqual({ counter: 'wonchars', event: 'warrior', amount: 1 });
    expect(a.progress).toContainEqual({ counter: 'wonchars_base', event: 'warrior', amount: 1 });
    const b = win({ wins: 3, psyWins: 2, fateSpent: 0 }, { gold: 2, objects: [{ uid: 1, id: 'sword' }, { uid: 2, id: 'axe' }] });
    expect(ids(b)).toContain('fate_free_win');
    for (const id of ['psy_only_win', 'poor_win', 'light_win']) expect(ids(b), id).not.toContain(id);
    // 非基础版角色只进 wonchars
    const c = win({ wins: 1 }, { char: 'knight', used: ['knight'] });
    expect(c.progress.map((x) => x.counter)).toContain('wonchars');
    expect(c.progress.map((x) => x.counter)).not.toContain('wonchars_base');
  });
});

describe('第二批奖励', () => {
  it('每类都补了新货；新类别落地特效、行动光环各有一个默认外观', () => {
    const n = (k: string) => REWARDS.filter((r) => r.kind === k && !r.base).length;
    expect(KINDS).toEqual(expect.arrayContaining(['land', 'aura']));
    expect(SLOT_KINDS).toEqual(expect.arrayContaining(['land', 'aura']));
    expect(KIND_ZH.land.name).toBe('落地特效');
    expect(DEFAULT_EQUIP.land).toBe('dust');
    expect(DEFAULT_EQUIP.aura).toBe('seat');
    expect(n('dice')).toBeGreaterThanOrEqual(12);
    expect(n('back')).toBeGreaterThanOrEqual(12);
    expect(n('base')).toBeGreaterThanOrEqual(10);
    expect(n('title')).toBeGreaterThanOrEqual(30);
    expect(n('kill')).toBeGreaterThanOrEqual(6);
    expect(n('hit')).toBeGreaterThanOrEqual(5);
    expect(n('finale')).toBeGreaterThanOrEqual(6);
    expect(n('avframe')).toBeGreaterThanOrEqual(9);
    expect(n('name')).toBeGreaterThanOrEqual(8);
    expect(n('land')).toBeGreaterThanOrEqual(6);
    expect(n('aura')).toBeGreaterThanOrEqual(5);
    // 赢局解锁的替换立绘：第一批 12 张 + 第二批 58 张 + 第三批 69 张（商店专属的另算）
    expect(REWARDS.filter((r) => r.kind === 'portrait' && !r.shop).length).toBe(139);
    for (const r of REWARDS) expect(sourceText(r.id), r.id).not.toBe('');
  });

  it('装备校验：没解锁的落地特效 / 光环装不上，解锁后能装', () => {
    const ctx = (ach: string[]) => ({ unlocked: unlockedRewards(ach), played: new Set<string>() });
    expect(applyEquip(DEFAULT_EQUIP, { land: 'void' }, ctx([]))).toMatch(/^还没解锁【虚空】：解锁【冥界猎手】/);
    expect(applyEquip(DEFAULT_EQUIP, { aura: 'nope' }, ctx([]))).toBe('没有这件奖励');
    expect(applyEquip(DEFAULT_EQUIP, { land: 'void', aura: 'gold' }, ctx(['nether_hunt', 'no_hurt_crown']))).toMatchObject({ land: 'void', aura: 'gold' });
    // 换回默认总是可以
    expect(applyEquip({ ...DEFAULT_EQUIP, land: 'void' }, { land: 'dust' }, ctx([]))).toMatchObject({ land: 'dust' });
  });

  it('旧数据兼容：存着的老装备没有新类别，读出来补默认；收到的老座位外观照常认', () => {
    const old = { dice: 'ivory', base: 'wood', frame: 'parchment', title: '', finale: 'gold' };
    expect(normalizeEquip(old, { unlocked: unlockedRewards([]), played: new Set() })).toEqual(DEFAULT_EQUIP);
    expect(cleanLook({ title: 'veteran', frame: 'crown' })).toEqual({ title: 'veteran', frame: 'crown' });
  });

  it('座位外观：落地特效、行动光环非默认才发；收到的不认识就丢掉', () => {
    expect(publicLook(DEFAULT_EQUIP)).toEqual({});
    const look = publicLook({ ...DEFAULT_EQUIP, land: 'petals', aura: 'rune', dice: 'jade', back: 'abyss' });
    expect(look).toEqual({ land: 'petals', aura: 'rune' });
    expect(cleanLook({ land: 'petals', aura: 'hack' })).toEqual({ land: 'petals' });
  });
});

describe('服务端：新计数器、集章、新类别装备（本地 node:sqlite）', () => {
  it('集章按角色去重；进度够了服务端补解锁；装备落地特效后进入座位外观', async () => {
    const db = new LocalDb(':memory:', 'migrations');
    const U = 'u_x';
    const chars = BASE_CHARS.slice(0, 4);
    // 同一个角色赢两次只算一章
    await applyReport(db.app, U, { unlocks: [], progress: [...chars, chars[0]].map((c) => ({ counter: 'wonchars' as const, event: c, amount: 1 })) });
    let mine = await applyReport(db.app, U, { unlocks: [{ id: 'nether_hunt', at: 5 }], progress: [{ counter: 'casts', event: 'o:a:0', amount: 30 }, { counter: 'casts', event: 'o:b:0', amount: 25 }] });
    expect(mine.totals.wonchars).toBe(4);
    expect(mine.totals.casts).toBe(55);
    expect(Object.keys(mine.unlocks).sort()).toEqual(['casts_50', 'nether_hunt', 'wonchars_4']);
    // 同一局的施法数重复上报取较大值
    mine = await applyReport(db.app, U, { unlocks: [], progress: [{ counter: 'casts', event: 'o:a:0', amount: 10 }] });
    expect(mine.totals.casts).toBe(55);
    const cos = await myCosmetics(db.app, U);
    expect(cos.unlocked).toEqual(expect.arrayContaining(['land:void', 'dice:jade', 'base:rune']));
    expect(cos.equip.land).toBe('dust');
    expect(await saveCosmetics(db.app, U, { aura: 'gold' })).toMatch(/^还没解锁/);
    const saved = await saveCosmetics(db.app, U, { land: 'void', dice: 'jade' });
    expect(typeof saved === 'string' ? saved : saved.equip).toMatchObject({ land: 'void', dice: 'jade' });
    expect(await seatLookOf(db.app, U)).toEqual({ land: 'void' });
  });
});

describe('引擎：成就用的统计项', () => {
  const seats = (n: number) => Array.from({ length: n }, (_, k) => ({ name: `AI${k + 1}`, ai: true }));
  function newGame(seed = 3): Game {
    const g = new Game({ seed, options: { ...DEFAULT_OPTIONS }, seats: seats(2), v: ENGINE_VERSION });
    for (let i = 0; i < 200 && g.s.phase !== 'play'; i++) {
      const d = g.waiting.find((_, j) => g.answers[j] === undefined)!;
      g.submit(d.seat, aiChoose(g, d));
    }
    return g;
  }
  function drive(g: Game, gen: Gen<unknown>) {
    try {
      let r = gen.next(undefined as unknown as string[]);
      while (!r.done) r = gen.next(r.value.map((d) => aiChoose(g, d)));
    } catch (e) {
      if (!(e instanceof EndTurn)) throw e;
    }
  }

  it('失去生命、施法、金币最高值都记进 tally', () => {
    const g = newGame();
    const p = g.s.players[0];
    Object.assign(p, { lives: 5, objects: [], followers: [], gold: 0 });
    drive(g, g.loseLife(p, 2, '测试'));
    expect(g.s.tally![0].hurt).toBe(2);
    g.gainGold(p, 7);
    g.loseGold(p, 5);
    g.gainGold(p, 1);
    expect(g.s.tally![0].maxGold).toBe(7);
    const c = g.inst('counterspell');
    p.spells.push(c);
    drive(g, castSpell(g, p, c));
    expect(g.s.tally![0].casts).toBe(1);
  });

  it('AI 打一局：统计项都是合理的数', () => {
    const g = new Game({ seed: 11, options: { ...DEFAULT_OPTIONS }, seats: seats(3), v: ENGINE_VERSION });
    for (let i = 0; i < 4000 && g.s.phase !== 'over'; i++) {
      const d = g.waiting.find((_, j) => g.answers[j] === undefined);
      if (!d) break;
      g.submit(d.seat, aiChoose(g, d));
    }
    for (const t of g.s.tally ?? []) {
      expect(t.psyWins ?? 0).toBeLessThanOrEqual(t.wins);
      expect(t.hurt ?? 0).toBeGreaterThanOrEqual(0);
      expect(t.maxGold ?? 0).toBeGreaterThanOrEqual(0);
      expect(Number.isInteger(t.casts ?? 0) && Number.isInteger(t.bought ?? 0) && Number.isInteger(t.quests ?? 0)).toBe(true);
    }
    // 三个座位里总有人失去过生命或施过法（4000 步足够发生）
    expect((g.s.tally ?? []).some((t) => (t.hurt ?? 0) + (t.casts ?? 0) > 0)).toBe(true);
  });
});
