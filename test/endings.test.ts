// 37 个结局：触发后不出错，胜负判定符合卡面
import { describe, expect, it } from 'vitest';
import { CARD, REG, drive, fixDice, packsFor, pull, table, type Driven } from './helpers/cardkit';
import { GameOver, type Game, type Gen } from '../src/engine/game';
import type { Decision, Player } from '../src/engine/types';
import { TREASURE_CHAMBER, MEETING_WITH_DESTINY } from '../src/data';
import { turn } from '../src/engine/turn';

function game(id: string, extra: string[] = []) {
  const e = REG.ending[id];
  const pack = e.pack === '__dragon_overlay' ? 'dragon' : e.pack;
  const g = table(packsFor(pack, [...(e.requires ?? []), ...extra]), { ending: e.pack === '__dragon_overlay' ? 'command' : id });
  g.s.ending = id;
  g.s.endingRevealed = true;
  const [p, q, r] = g.s.players;
  for (const x of g.s.players) x.fate = 0;
  return { g, e, p, q, r };
}
const toCrown = (p: Player) => {
  p.space = 'crown';
  p.inner = { done: true };
};
const go = <T>(g: Game, gen: Gen<T> | undefined, pick?: (d: Decision) => string | undefined): Driven<T> => {
  if (!gen) throw new Error('结局没有这个时点');
  const r = drive(g, gen, pick);
  if (r.thrown) throw r.thrown;
  return r;
};
const winnerOf = (r: Driven<unknown>) => (r.stop instanceof GameOver ? r.stop.winner : undefined);
const over = (r: Driven<unknown>) => r.stop instanceof GameOver;
/** 抛出 GameOver 的同步检查 */
const checkOver = (f: () => void): GameOver | null => {
  try {
    f();
  } catch (e) {
    if (e instanceof GameOver) return e;
    throw e;
  }
  return null;
};
const strong = (p: Player) => {
  p.str = 30;
  p.craft = 30;
};
const choose = (v: string) => (d: Decision) => d.options.find((o) => o.v === v || o.label.includes(v))?.v;
const outAll = (g: Game, keep: Player) => g.s.players.forEach((x) => { if (x !== keep) { x.out = true; x.char = null; } });

describe('结局', () => {
  it('赢家通吃（winner_takes_all）：第一个在宝藏室击败黑暗领主的角色立即获胜', () => {
    const { g, p } = game('winner_takes_all');
    strong(p);
    p.space = TREASURE_CHAMBER;
    const r = go(g, REG.space.treasure_chamber(g, p, 'treasure_chamber'), choose('str'));
    expect(winnerOf(r)).toBe(p.seat);
  });

  it('王冠与权杖（end_crown_and_sceptre）：独占王冠时每名角色回合开始自动施放谕令术；有人登上王冠后不能治疗', () => {
    const { g, e, p, q } = game('end_crown_and_sceptre');
    toCrown(p);
    g.s.crownReached = true;
    q.lives = 3;
    go(g, e.turnStart!(g, q));
    expect(q.lives).toBe(2);
    expect(e.noHealing!(g)).toBe(true);
    outAll(g, p);
    expect(checkOver(() => g.checkWin())?.winner).toBe(p.seat);
  });

  it('冰雪女王（end_ice_queen）：在王冠上连胜 4 次打掉她全部生命的角色获胜', () => {
    const { g, e, p } = game('end_ice_queen');
    strong(p);
    toCrown(p);
    const r = go(g, e.crownArrive!(g, p), choose('str'));
    const r2 = over(r) ? r : go(g, e.crownTurn!(g, p), choose('str'));
    expect(winnerOf(r2)).toBe(p.seat);
  });

  it('术士任务（end_warlock_quests）：开局每人 4 个任务；带着 4 个已完成任务登上王冠获胜', () => {
    const { g, e, p } = game('end_warlock_quests');
    g.s.players.forEach((x) => { x.quest = null; x.moreQuests = undefined; });
    go(g, e.setup!(g));
    expect([p.quest, ...(p.moreQuests ?? [])].filter(Boolean)).toHaveLength(4);
    expect(e.crownReady!(g, p)).toBe(false);
    p.questsDone = 4;
    toCrown(p);
    const r = go(g, e.crownArrive!(g, p));
    expect(winnerOf(over(r) ? r : go(g, e.crownTurn!(g, p)))).toBe(p.seat);
  });

  it('刺客公会（end_assassins_guild）：带着 4 张领过赏金的通缉令登上王冠获胜', () => {
    const { g, e, p } = game('end_assassins_guild');
    g.s.ext[`bounty${p.seat}`] = 4;
    toCrown(p);
    const r = go(g, e.crownArrive!(g, p));
    expect(winnerOf(over(r) ? r : go(g, e.crownTurn!(g, p)))).toBe(p.seat);
  });

  it('商人公会（end_merchants_guild）：带着 20 金币登上王冠获胜；身无分文的回合开始可以得 1 金币', () => {
    const { g, e, p, q } = game('end_merchants_guild');
    q.gold = 0;
    go(g, e.turnStart!(g, q), (d) => d.options.find((o) => o.v === 'yes')?.v);
    expect(q.gold).toBe(1);
    expect(e.crownReady!(g, p)).toBe(false);
    p.gold = 20;
    toCrown(p);
    const r = go(g, e.crownArrive!(g, p));
    expect(winnerOf(over(r) ? r : go(g, e.crownTurn!(g, p)))).toBe(p.seat);
  });

  it('盗贼公会（end_thieves_guild）：掷 1–2 从其他每名角色各拿 1 金币；交不出来的被杀死', () => {
    const { g, e, p, q, r: x } = game('end_thieves_guild');
    toCrown(p);
    q.gold = 2;
    x.gold = 0;
    fixDice(g, [1]);
    go(g, e.crownTurn!(g, p));
    expect(q.gold).toBe(1);
    expect(x.char, '交不出金币的角色被杀死').toBeNull();
  });

  it('鹰王（end_eagle_king）：连胜打掉鹰王全部生命获胜；输了被移到峭壁', () => {
    const { g, e, p } = game('end_eagle_king');
    strong(p);
    toCrown(p);
    const r = go(g, e.crownArrive!(g, p), choose('str'));
    expect(winnerOf(over(r) ? r : go(g, e.crownTurn!(g, p), choose('str')))).toBe(p.seat);
    const lose = game('end_eagle_king');
    toCrown(lose.p);
    fixDice(lose.g, [], 3);
    go(lose.g, lose.e.crownArrive!(lose.g, lose.p));
    expect(lose.p.space).toBe('o8');
  });

  it('末日之手（end_hand_of_doom）：掷 6 其他所有角色被杀死，你获胜；掷 1 所有人都被杀死', () => {
    const { g, e, p } = game('end_hand_of_doom');
    toCrown(p);
    fixDice(g, [6]);
    expect(winnerOf(go(g, e.crownTurn!(g, p)))).toBe(p.seat);
    const b = game('end_hand_of_doom');
    toCrown(b.p);
    fixDice(b.g, [1]);
    const r = go(b.g, b.e.crownTurn!(b.g, b.p));
    expect(over(r)).toBe(true);
    expect(winnerOf(r)).toBeNull();
  });

  it('大混战（end_battle_royale）：没有护符的角色出局，带护符的被拉上王冠轮流对决，最后一人获胜', () => {
    const { g, e, p, q, r: x } = game('end_battle_royale');
    strong(p);
    q.objects = [pull(g, 'talisman_card')];
    toCrown(p);
    const r = go(g, e.crownArrive!(g, p));
    expect(x.out, '没护符的出局').toBe(true);
    const r2 = over(r) ? r : go(g, e.crownTurn!(g, p));
    expect(winnerOf(r2)).toBe(p.seat);
  });

  it('漫游癖（end_wanderlust）：带着 3 张面朝下的路途登上王冠获胜', () => {
    const { g, e, p } = game('end_wanderlust');
    expect(e.crownReady!(g, p)).toBe(false);
    g.s.ext[`wander${p.seat}`] = 3;
    toCrown(p);
    const r = go(g, e.crownArrive!(g, p));
    expect(winnerOf(over(r) ? r : go(g, e.crownTurn!(g, p)))).toBe(p.seat);
  });

  it('四季之战（end_war_of_seasons）：第一个登上王冠收走所有人的命运、所有人移到森林；之后在天命之约击败奥伯龙 / 提泰妮娅的角色获胜', () => {
    const { g, e, p, q } = game('end_war_of_seasons');
    for (const x of g.s.players) x.fate = 2;
    toCrown(p);
    const r = go(g, e.crownArrive!(g, p));
    expect(over(r)).toBe(false);
    expect(q.fate).toBe(0);
    expect(q.space).toBe('o22');
    // 之后：q 在天命之约挑战
    strong(q);
    q.space = MEETING_WITH_DESTINY;
    g.s.active = q.seat;
    const r2 = go(g, REG.space.meeting_with_destiny(g, q, 'meeting_with_destiny'), (d) => d.options[0]?.v);
    expect(winnerOf(r2)).toBe(q.seat);
  });

  it('命运审判（end_judged_by_fate）：回合开始掷骰（每点命运 +1），1–2 被杀死；最后存活的获胜', () => {
    const { g, e, p, q } = game('end_judged_by_fate');
    toCrown(p);
    go(g, e.crownArrive!(g, p));
    expect(p.space, '内域的角色都被传送到威能之门').toBe('m0');
    fixDice(g, [1]);
    q.fate = 0;
    go(g, e.turnStart!(g, q));
    expect(q.char).toBeNull();
  });

  it('恶魔领主（end_demon_lord）：用技巧连胜夺走他 4 条生命的角色获胜', () => {
    const { g, e, p } = game('end_demon_lord');
    strong(p);
    toCrown(p);
    const r = go(g, e.crownArrive!(g, p));
    expect(winnerOf(over(r) ? r : go(g, e.crownTurn!(g, p)))).toBe(p.seat);
  });

  it('审判日（end_judgement_day）：掷 6 以上获胜；掷 4–5 和同阵营的角色共同获胜', () => {
    const { g, e, p } = game('end_judgement_day');
    toCrown(p);
    fixDice(g, [6, 6, 6, 6]);
    const r = go(g, e.crownArrive!(g, p), (d) => d.options.find((o) => o.label.includes('光明'))?.v);
    expect(winnerOf(over(r) ? r : go(g, e.crownTurn!(g, p)))).toBe(p.seat);
    const b = game('end_judgement_day');
    toCrown(b.p);
    b.q.align = b.p.align;
    b.r.align = 'evil';
    // 掷 4，两票光明一票黑暗：4 + 2 − 1 = 5 → 和同阵营的角色一同获胜
    fixDice(b.g, [4]);
    const r2 = go(b.g, b.e.crownArrive!(b.g, b.p), (d) => d.options.find((o) => o.label.includes(d.seat === 2 ? '黑暗' : '光明'))?.v);
    expect(over(r2)).toBe(true);
    expect((r2.stop as GameOver).winners).toEqual([b.p.seat, b.q.seat]);
  });

  it('圣池（end_sacred_pool）：带着 4 张以上任务奖励登上王冠获胜', () => {
    const { g, e, p } = game('end_sacred_pool');
    expect(e.crownReady!(g, p)).toBe(false);
    g.s.ext[`poolGot${p.seat}`] = 4;
    toCrown(p);
    const r = go(g, e.crownArrive!(g, p));
    expect(winnerOf(over(r) ? r : go(g, e.crownTurn!(g, p)))).toBe(p.seat);
  });

  it('血月狼人（end_blood_moon_werewolf）：王冠上的非狼化者连续打掉狼人 4 条生命获胜', () => {
    const { g, e, p } = game('end_blood_moon_werewolf');
    strong(p);
    toCrown(p);
    const r = go(g, e.crownArrive!(g, p), choose('str'));
    expect(winnerOf(over(r) ? r : go(g, e.crownTurn!(g, p), choose('str')))).toBe(p.seat);
  });

  it('可怖黑洞（end_horrible_black_void）：第一个遭遇它的角色连同财物被吸进黑洞、输掉游戏，然后换另一张暗置结局', () => {
    const { g, e, p } = game('end_horrible_black_void');
    p.gold = 3;
    toCrown(p);
    const r = go(g, e.crownArrive!(g, p));
    expect(p.out).toBe(true);
    expect(g.s.ending, '换上了另一张结局').not.toBe('end_horrible_black_void');
    void r;
  });

  it('持光者（end_lightbearers）：只能用善良角色；有人登上王冠时所有人共同获胜', () => {
    const { g, e, p } = game('end_lightbearers');
    expect(e.charFilter!('elf')).toBe(true);
    expect(e.charFilter!('wizard')).toBe(false);
    g.s.ext.lightPool = 6;
    toCrown(p);
    const r = go(g, e.crownArrive!(g, p));
    const r2 = over(r) ? r : go(g, e.crownTurn!(g, p));
    expect(over(r2)).toBe(true);
    expect((r2.stop as GameOver).winners?.length ?? 1).toBeGreaterThan(1);
  });

  it('蔓延的烈焰（end_spreading_flames）：翻开时所有人传送到外域 / 中域；最后存活的获胜', () => {
    const { g, e, p } = game('end_spreading_flames');
    toCrown(p);
    go(g, e.crownArrive!(g, p));
    expect(/^[om]\d+$/.test(p.space), '离开了内域').toBe(true);
    outAll(g, p);
    expect(checkOver(() => g.checkWin())?.winner).toBe(p.seat);
  });

  it('英雄崛起（end_a_hero_rises）：带着 13 点以上命运登上王冠获胜', () => {
    const { g, e, p } = game('end_a_hero_rises');
    expect(e.crownReady!(g, p)).toBe(false);
    p.fate = 13;
    toCrown(p);
    const r = go(g, e.crownArrive!(g, p));
    expect(winnerOf(over(r) ? r : go(g, e.crownTurn!(g, p)))).toBe(p.seat);
  });

  it('烈焰王冠（end_crown_of_flame）：翻开的人戴上王冠，内域的人都被传送出去；戴王冠的人回合开始失去 1 条生命', () => {
    const { g, e, p } = game('end_crown_of_flame');
    toCrown(p);
    go(g, e.crownArrive!(g, p));
    expect(p.space).not.toBe('crown');
    const lives = p.lives;
    go(g, e.turnStart!(g, p));
    expect(p.lives).toBe(lives - 1);
  });

  it('末日王冠（end_armageddon_crown）：独自在王冠上掷 4–6 弃掉顶部预兆；最后一张被弃掉时王冠上的角色获胜', () => {
    const { g, e, p } = game('end_armageddon_crown');
    toCrown(p);
    g.s.ext.omens = ['omen_doom'];
    fixDice(g, [5]);
    const r = go(g, e.crownTurn!(g, p));
    expect(winnerOf(r)).toBe(p.seat);
  });

  it('末日（end_of_days）：杀死王冠上的末日之兽（力量 / 技巧 18）的角色获胜', () => {
    const { g, e, p } = game('end_of_days');
    strong(p);
    toCrown(p);
    const r = go(g, e.crownArrive!(g, p), choose('str'));
    expect(winnerOf(over(r) ? r : go(g, e.crownTurn!(g, p), choose('str')))).toBe(p.seat);
  });

  it('龙王（dragon_overlay）：在王冠上击败龙王最后一条生命的角色获胜', () => {
    const { g, e, p } = game('dragon_overlay');
    strong(p);
    g.s.ext.lordLives = { varthrax: 2, cadorus: 2, grilipus: 2 };
    toCrown(p);
    expect(winnerOf(go(g, e.crownTurn!(g, p), choose('str')))).toBe(p.seat);
  });

  it('龙之王（end_dragon_king）：掷 5–6 攻击龙王，连胜移除他全部生命获胜；掷 1–2 没有护符就被杀死', () => {
    const { g, e, p } = game('end_dragon_king');
    strong(p);
    toCrown(p);
    fixDice(g, [6], 3);
    expect(winnerOf(go(g, e.crownTurn!(g, p), choose('str')))).toBe(p.seat);
    const b = game('end_dragon_king');
    toCrown(b.p);
    fixDice(b.g, [1]);
    go(b.g, b.e.crownTurn!(b.g, b.p));
    expect(b.p.char).toBeNull();
  });

  it('龙之国度（end_domain_of_dragons）：开局随机一位龙主成为龙王；在王冠上移除他最后一条生命的角色获胜', () => {
    const { g, e, p } = game('end_domain_of_dragons');
    go(g, e.setup!(g));
    expect(['varthrax', 'cadorus', 'grilipus']).toContain(g.s.ext.dragonKing);
    strong(p);
    (g.s.ext.lordLives as Record<string, number>)[g.s.ext.dragonKing as string] = 1;
    toCrown(p);
    const r = go(g, e.crownArrive!(g, p), choose('str'));
    expect(winnerOf(over(r) ? r : go(g, e.crownTurn!(g, p), choose('str')))).toBe(p.seat);
  });

  it('屠龙者（end_dragon_slayers）：三位龙主的龙鳞拿光后，龙鳞最多的角色获胜', () => {
    const { g, e, p } = game('end_dragon_slayers');
    go(g, e.setup!(g));
    strong(p);
    g.s.ext.slayerScales = { varthrax: 0, cadorus: 0, grilipus: 1 };
    toCrown(p);
    const r = go(g, e.crownTurn!(g, p), (d) => d.options.find((o) => o.label.includes('格里利普斯') || o.v === 'grilipus')?.v ?? choose('str')(d));
    expect(winnerOf(r)).toBe(p.seat);
  });

  it('潘多拉魔盒（end_pandoras_box）：封住王冠后不能恢复生命；其他角色全死他获胜', () => {
    const { g, e, p } = game('end_pandoras_box');
    toCrown(p);
    go(g, e.crownArrive!(g, p));
    expect(e.noHealing!(g)).toBe(true);
    outAll(g, p);
    const over1 = checkOver(() => e.check!(g)) ?? checkOver(() => g.checkWin());
    expect(over1?.winner).toBe(p.seat);
  });

  it('试炼长廊（end_the_gauntlet）：内域每格放冥界牌；闯过王冠上的牌抵达王冠的角色获胜', () => {
    const { g, e, p } = game('end_the_gauntlet');
    go(g, e.setup!(g));
    const placed = Object.values(g.s.spaces).flatMap((st) => st.cards).filter((c) => CARD[c.id]?.deck === 'nether');
    expect(placed.length + Object.keys((g.s.ext.gauntlet as object | undefined) ?? {}).length).toBeGreaterThan(0);
    strong(p);
    toCrown(p);
    const r = go(g, e.crownArrive!(g, p));
    expect(winnerOf(over(r) ? r : go(g, e.crownTurn!(g, p)))).toBe(p.seat);
  });

  it('狩猎（end_the_hunt）：击败 4 个以上冥界敌人并抵达王冠获胜', () => {
    const { g, e, p } = game('end_the_hunt');
    expect(e.crownReady!(g, p)).toBe(false);
    p.tokens = { nether: 4 };
    toCrown(p);
    const r = go(g, e.crownArrive!(g, p));
    expect(winnerOf(over(r) ? r : go(g, e.crownTurn!(g, p)))).toBe(p.seat);
  });

  it('谕令王冠（end_crown_of_command）：独自在王冠上施放谕令术，掷 4–6 其他所有角色各失去 1 条生命', () => {
    const { g, e, p, q } = game('end_crown_of_command');
    toCrown(p);
    fixDice(g, [5]);
    // 结局本身不接管王冠上的回合（crownTurn 返回 false），走标准的谕令术
    expect(go(g, e.crownTurn!(g, p)).value).toBe(false);
    go(g, turn(g, p), (d) => d.options.find((o) => o.v === 'command')?.v);
    expect(q.lives).toBe(4);
    expect(p.lives).toBe(5);
  });

  it('死亡之舞（end_danse_macabre）：独自在王冠上派死神去拜访一名角色', () => {
    const { g, e, p } = game('end_danse_macabre');
    toCrown(p);
    const target = g.s.players[1];
    go(g, e.crownTurn!(g, p), (d) => (d.prompt.includes('派死神去找谁') ? String(target.seat) : undefined));
    expect(g.s.reaper, '死神被派到目标所在的格子').toBe(target.space);
  });

  it('永恒王冠（end_eternal_crown）：掷 3–5 其他所有角色失去 1 条生命；掷 1 自己失去 1 条', () => {
    const { g, e, p, q } = game('end_eternal_crown');
    toCrown(p);
    fixDice(g, [4]);
    go(g, e.crownTurn!(g, p));
    expect(q.lives).toBe(4);
    expect(p.lives).toBe(5);
    const b = game('end_eternal_crown');
    toCrown(b.p);
    fixDice(b.g, [1]);
    go(b.g, b.e.crownTurn!(b.g, b.p));
    expect(b.p.lives).toBe(4);
  });

  it('诅咒教团（end_cult_of_the_damned）：翻开时在六处放居民当邪教徒；版图上没有邪教徒了所有人都赢', () => {
    const { g, e, p } = game('end_cult_of_the_damned');
    toCrown(p);
    go(g, e.crownArrive!(g, p));
    expect(g.s.ext.cult).toBeTruthy();
    // 清掉所有邪教徒：所有人获胜
    for (const st of Object.values(g.s.spaces)) st.cards = st.cards.filter((c) => CARD[c.id]?.deck !== 'denizen');
    const r = go(g, e.turnStart!(g, p));
    expect(over(r)).toBe(true);
  });

  it('奇迹之地（end_lands_of_wonder）：带着 12 张以上收藏到达王冠获胜', () => {
    const { g, e, p } = game('end_lands_of_wonder');
    expect(e.crownReady!(g, p)).toBe(false);
    p.tokens = { wonder: 12 };
    toCrown(p);
    const r = go(g, e.crownArrive!(g, p));
    expect(winnerOf(over(r) ? r : go(g, e.crownTurn!(g, p)))).toBe(p.seat);
  });

  it('唯一护符（end_one_talisman）：只有一张护符，持有者力量、技巧各 +2；持有它到达王冠获胜', () => {
    const { g, e, p } = game('end_one_talisman');
    go(g, e.setup!(g));
    const id = g.s.ext.oneTalisman as string;
    expect(id).toBeTruthy();
    p.objects = [pull(g, id)];
    toCrown(p);
    const r = go(g, e.crownArrive!(g, p));
    expect(winnerOf(over(r) ? r : go(g, e.crownTurn!(g, p)))).toBe(p.seat);
  });
});

it('结局卡（ending 牌堆）都有对应的结局实现', () => {
  for (const c of Object.values(CARD)) if (c.deck === 'ending') expect(REG.ending[c.id], c.id).toBeDefined();
  void turn;
});
