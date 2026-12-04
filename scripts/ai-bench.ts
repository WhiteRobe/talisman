// AI 评测：新 AI 对基线（scripts/ai-baseline.ts，优化前的原样拷贝）对打，统计胜率和“犯傻”指标。
//
//   npx tsx scripts/ai-bench.ts [--games=200] [--seed=1] [--seats=4] [--packs=base,dungeon] [--variants=reaper,quests]
//        [--ending=command] [--a=adventurer] [--b=baseline] [--jobs=6] [--steps=20000] [--suite | --only=城市,龙] [--trace=种子] [--off=fight,move] [--set=goInner=11]
//
// 每个种子打两局：A 坐偶数座位一局、坐奇数座位一局（同一种子的角色候选、牌序开局一样），消除先手和座位偏差。
// --games 是总局数（取偶数）。--suite 依次跑一组常用扩展组合（--only=城市,龙 只跑其中几组）。--trace=种子 只打一局并打印 A 方的每个决策。
// AI 的随机扰动（g.aiRandom）换成按种子定死的伪随机，同一参数重跑结果一致。
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Game, ENGINE_VERSION } from '../src/engine/game';
import { aiChoose, aiScores, aiTuning } from '../src/ai';
import { aiChooseBaseline } from './ai-baseline';
import { DEFAULT_OPTIONS, type Choice, type Decision, type Player } from '../src/engine/types';
import { alive, capacity, hasTalisman, isTalismanId, objectLoad, protectedObj } from '../src/engine/stats';
import { itemValue } from '../src/engine/encounter';
import { foesAt } from '../src/engine/odds';
import { SPACE } from '../src/data';

type Brain = (g: Game, d: Decision) => Choice;
const BRAINS: Record<string, Brain> = {
  baseline: (g, d) => aiChooseBaseline(g, d, 'adventurer'),
  'baseline-novice': (g, d) => aiChooseBaseline(g, d, 'novice'),
  novice: (g, d) => aiChoose(g, d, 'novice'),
  adventurer: (g, d) => aiChoose(g, d, 'adventurer'),
  /** 冒险者估值、几乎不加扰动（试过当“大师”档：和 adventurer 对打 49.5%，并不更强） */
  steady: (g, d) => {
    const r = g.aiRandom;
    g.aiRandom = () => r.call(g) * 0.25;
    try {
      return aiChoose(g, d, 'adventurer');
    } finally {
      g.aiRandom = r;
    }
  },
};

const arg = (k: string, def: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? def;
const flag = (k: string) => process.argv.includes(`--${k}`);

interface Cfg {
  games: number;
  seed: number;
  seats: number;
  packs: string[];
  variants: string[];
  ending: string;
  a: string;
  b: string;
  steps: number;
  /** 关掉的改进项（aiTuning.off），做单项对比 */
  off: string[];
  /** 覆盖的 AI 参数（aiTuning.p） */
  set: Record<string, number>;
}

/** 一方（A / B）在一局里的计数 */
interface SideStats {
  seats: number;
  playerTurns: number;
  deaths: number;
  fights: number;
  losses: number;
  fateSpent: number;
  /** 胜率 < 30%、能回避却硬打 */
  badFight: number;
  /** 只剩 1 条命、输面 > 50% 还开打（能回避） */
  lethalFight: number;
  /** 只剩 1 条命还走到输面 > 50% 的敌人格上 */
  dangerMove: number;
  /** A→B→A 来回走 */
  osc: number;
  /** 回合结束还在原地（不算阵亡、被跳过） */
  idle: number;
  /** 背包满了还揣着估值 ≤ 0 的东西（每回合开始检查一次） */
  junk: number;
  /** 有护符、进了内域后的回合数 */
  innerTurns: number;
  /** 拿到第一张护符的轮数（每个座位一次） */
  talRounds: number[];
  /** 第一次到中域、第一次进内域的轮数 */
  midRounds: number[];
  innerRounds: number[];
}

interface GameRec {
  seed: number;
  swap: boolean;
  winner: 'A' | 'B' | null;
  capped: boolean;
  rounds: number;
  turns: number;
  steps: number;
  ending: string;
  reason: string;
  /** 第一个登上谕令王冠的一方、轮数 */
  crownFirst: 'A' | 'B' | null;
  crownRound: number;
  side: { A: SideStats; B: SideStats };
}

const blank = (): SideStats => ({ seats: 0, playerTurns: 0, deaths: 0, fights: 0, losses: 0, fateSpent: 0, badFight: 0, lethalFight: 0, dangerMove: 0, osc: 0, idle: 0, junk: 0, innerTurns: 0, talRounds: [], midRounds: [], innerRounds: [] });

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const EVADE = (v: string) => v === 'evade' || v.startsWith('evade:') || v === 'pay';

export function playOne(cfg: Cfg, seed: number, swap: boolean, trace = false): GameRec {
  const sideOf = Array.from({ length: cfg.seats }, (_, k): 'A' | 'B' => ((k % 2 === 0) !== swap ? 'A' : 'B'));
  const brain = { A: BRAINS[cfg.a], B: BRAINS[cfg.b] };
  if (!brain.A || !brain.B) throw new Error(`没有这个 AI：${cfg.a} / ${cfg.b}（可选 ${Object.keys(BRAINS).join('、')}）`);
  aiTuning.off = new Set(cfg.off ?? []);
  aiTuning.p = { ...(cfg.set ?? {}) };
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs: cfg.packs, variants: cfg.variants, ending: cfg.ending }, seats: sideOf.map((s, k) => ({ name: `${s}${k}`, ai: true })), v: ENGINE_VERSION });
  g.aiRandom = mulberry(seed * 2 + (swap ? 1 : 0));
  const side = { A: blank(), B: blank() };
  for (const s of sideOf) side[s].seats++;
  const hist: string[][] = sideOf.map(() => []);
  const talGot = sideOf.map(() => false);
  const midGot = sideOf.map(() => false);
  const innerGot = sideOf.map(() => false);
  let turnKey = `${g.s.turn}`;
  let turnSeat = g.s.active;
  let turnStart = g.s.players[turnSeat]?.space;
  let turnChar = g.s.players[turnSeat]?.char;
  let steps = 0;
  let crownFirst: 'A' | 'B' | null = null;
  let crownRound = 0;
  const closeTurn = () => {
    const p = g.s.players[turnSeat];
    if (!p || g.s.phase !== 'play') return;
    const st = side[sideOf[p.seat]];
    st.playerTurns++;
    if (!alive(p) || p.char !== turnChar) return;
    const h = hist[p.seat];
    h.push(p.space);
    if (h.length >= 3 && h[h.length - 1] === h[h.length - 3] && h[h.length - 1] !== h[h.length - 2]) st.osc++;
    if (p.space === turnStart && p.miss === 0 && p.space !== 'crown') {
      st.idle++;
      if (trace && sideOf[p.seat] === 'A') console.log(`  （${p.name} 这回合停在原地 ${p.space}）`);
    }
    if (hasTalisman(p) && SPACE[p.space]?.region === 'inner') st.innerTurns++;
  };
  while (!g.over && steps < cfg.steps) {
    const d = g.waiting.find((_, j) => g.answers[j] === undefined);
    if (!d) throw new Error(`卡死（seed ${seed}）`);
    const p = g.p(d.seat);
    const who = sideOf[d.seat];
    const st = side[who];
    if (d.tag === 'turnMenu' && alive(p)) {
      if (objectLoad(p) >= capacity(p) && p.objects.some((o) => !protectedObj(o) && !isTalismanId(o.id) && itemValue(g, p, o) <= -0.3)) st.junk++;
    }
    const v = brain[who](g, d);
    if (trace && who === 'A') {
      const sc = cfg.a.startsWith('baseline') ? null : aiScores(g, d);
      console.log(`[r${g.s.round} t${g.s.turn} ${p.name}/${p.char} 命${p.lives} 运${p.fate} 金${p.gold} 力${p.str} 技${p.craft} @${p.space}] ${d.tag}「${d.prompt}」${d.odds ? ` 胜${(d.odds.win * 100).toFixed(0)}% 负${(d.odds.lose * 100).toFixed(0)}%` : ''}\n    ${d.options.map((o, i) => `${o.v === v ? '>' : ' '}${o.v}:${o.label}${o.rate !== undefined ? `(r${o.rate.toFixed(2)})` : ''}${sc ? `[${sc[i].toFixed(2)}]` : ''}`).join(' | ')}`);
    }
    if (d.tag === 'fight' && v === 'roll' && d.odds && d.options.some((o) => EVADE(o.v))) {
      if (d.odds.win < 0.3) st.badFight++;
      if (p.lives === 1 && d.odds.lose > 0.5) st.lethalFight++;
    }
    if (d.tag === 'move' && p.lives === 1 && SPACE[v]) {
      try {
        if (foesAt(g.s, p.seat, v).some((f) => !f.passive && f.odds && f.odds.lose > 0.5)) st.dangerMove++;
      } catch {
        /* 算不了就不计 */
      }
    }
    const err = g.submit(d.seat, v);
    if (err) throw new Error(`seed ${seed}：${err}（${d.prompt} → ${v}）`);
    steps++;
    if (!crownFirst) {
      const c = g.s.players.find((q) => q.space === 'crown' && alive(q));
      if (c) {
        crownFirst = sideOf[c.seat];
        crownRound = g.s.round;
      }
    }
    for (const q of g.s.players) {
      const r = SPACE[q.space]?.region;
      if (!midGot[q.seat] && r === 'middle') {
        midGot[q.seat] = true;
        side[sideOf[q.seat]].midRounds.push(g.s.round);
      }
      if (!innerGot[q.seat] && (r === 'inner' || r === 'crown')) {
        innerGot[q.seat] = true;
        side[sideOf[q.seat]].innerRounds.push(g.s.round);
      }
    }
    for (const q of g.s.players) if (!talGot[q.seat] && hasTalisman(q)) {
      talGot[q.seat] = true;
      side[sideOf[q.seat]].talRounds.push(g.s.round);
    }
    const key = `${g.s.turn}`;
    if (key !== turnKey) {
      closeTurn();
      turnKey = key;
      turnSeat = g.s.active;
      turnStart = g.s.players[turnSeat]?.space;
      turnChar = g.s.players[turnSeat]?.char;
    }
  }
  if (trace) {
    console.log(g.s.players.map((q) => `${q.name}/${q.char}@${q.space} 命${q.lives} 力${q.str} 技${q.craft} 物品[${q.objects.map((o) => o.id).join(',')}] 随从[${q.followers.map((o) => o.id).join(',')}]${q.out ? ' 出局' : ''}`).join('\n'));
    console.log(g.s.log.slice(-16).map((l) => l.t).join('\n'));
  }
  for (const q of g.s.players) {
    const t = g.s.tally?.[q.seat];
    const st = side[sideOf[q.seat]];
    if (!t) continue;
    st.deaths += t.deaths;
    st.fights += t.fights;
    st.losses += t.losses;
    st.fateSpent += t.fateSpent;
  }
  const w = g.s.winner;
  return { seed, swap, winner: w == null ? null : sideOf[w], capped: !g.over, rounds: g.s.round, turns: g.s.turn, steps, ending: g.s.ending, reason: g.s.winReason ?? '', crownFirst, crownRound, side };
}

// ---------------------------------------------------------------------
// 汇总
// ---------------------------------------------------------------------

function wilson(k: number, n: number): [number, number] {
  if (!n) return [0, 0];
  const z = 1.96;
  const ph = k / n;
  const den = 1 + (z * z) / n;
  const c = (ph + (z * z) / (2 * n)) / den;
  const h = (z * Math.sqrt((ph * (1 - ph)) / n + (z * z) / (4 * n * n))) / den;
  return [c - h, c + h];
}

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : '-');
const f2 = (x: number) => (Number.isFinite(x) ? x.toFixed(2) : '-');

export function summarize(cfg: Cfg, recs: GameRec[], label: string): string[] {
  const n = recs.length;
  const wa = recs.filter((r) => r.winner === 'A').length;
  const wb = recs.filter((r) => r.winner === 'B').length;
  const decided = wa + wb;
  const [lo, hi] = wilson(wa, decided);
  const capped = recs.filter((r) => r.capped).length;
  const nowin = recs.filter((r) => !r.capped && r.winner === null).length;
  const avg = (f: (r: GameRec) => number) => recs.reduce((a, r) => a + f(r), 0) / Math.max(1, n);
  type NumKey = Exclude<keyof SideStats, 'talRounds' | 'midRounds' | 'innerRounds'>;
  const sum = (s: 'A' | 'B', k: NumKey) => recs.reduce((a, r) => a + r.side[s][k], 0);
  const per100 = (s: 'A' | 'B', k: NumKey) => (100 * sum(s, k)) / Math.max(1, sum(s, 'playerTurns'));
  const perSeatGame = (s: 'A' | 'B', k: NumKey) => sum(s, k) / Math.max(1, sum(s, 'seats'));
  const tal = (s: 'A' | 'B', k: 'talRounds' | 'midRounds' | 'innerRounds' = 'talRounds') => {
    const all = recs.flatMap((r) => r.side[s][k]);
    return [all.length / Math.max(1, sum(s, 'seats')), all.reduce((a, x) => a + x, 0) / Math.max(1, all.length)];
  };
  const out: string[] = [];
  out.push(`### ${label}`);
  out.push(`${n} 局（${cfg.seats} 人，packs=${cfg.packs.join('+')}${cfg.variants.length ? `，variants=${cfg.variants.join('+')}` : ''}，ending=${cfg.ending}），A=${cfg.a}，B=${cfg.b}${cfg.off?.length ? `，关掉 ${cfg.off.join(',')}` : ''}${Object.keys(cfg.set ?? {}).length ? `，参数 ${JSON.stringify(cfg.set)}` : ''}`);
  out.push('');
  out.push(`- A 胜率（分出胜负的局里）：**${pct(wa / Math.max(1, decided))}**（95% CI ${pct(lo)}–${pct(hi)}；A ${wa} 胜 / B ${wb} 胜）`);
  const rs = recs.map((r) => r.rounds).sort((a, b) => a - b);
  const q = (x: number) => rs[Math.min(rs.length - 1, Math.floor(x * rs.length))] ?? 0;
  out.push(`- 平均 ${f1(avg((r) => r.rounds))} 轮（中位 ${q(0.5)}，P90 ${q(0.9)}，最长 ${rs[rs.length - 1]} 轮 seed ${recs.find((r) => r.rounds === rs[rs.length - 1])?.seed}）、${f1(avg((r) => r.turns))} 回合、${Math.round(avg((r) => r.steps))} 步；超出步数上限 ${capped} 局（${pct(capped / Math.max(1, n))}），无人获胜结束 ${nowin} 局`);
  const cf = recs.filter((r) => r.crownFirst);
  const cfA = cf.filter((r) => r.crownFirst === 'A').length;
  const cfWin = cf.filter((r) => r.winner === r.crownFirst).length;
  out.push(`- 先登上谕令王冠：A ${cfA} 局 / B ${cf.length - cfA} 局（平均第 ${f1(cf.reduce((a, r) => a + r.crownRound, 0) / Math.max(1, cf.length))} 轮）；先登顶的一方最终获胜 ${pct(cfWin / Math.max(1, cf.length))}`);
  const endings = [...new Set(recs.map((r) => r.ending))];
  if (endings.length > 1 || endings[0] !== 'command') out.push(`- 各结局：${endings.map((e) => { const rs = recs.filter((r) => r.ending === e); const a = rs.filter((r) => r.winner === 'A').length; const b = rs.filter((r) => r.winner === 'B').length; return `${e} ${a}:${b}`; }).join('，')}`);
  out.push('');
  out.push('| 指标 | A | B |');
  out.push('|---|---|---|');
  const row = (name: string, fa: (s: 'A' | 'B') => string) => out.push(`| ${name} | ${fa('A')} | ${fa('B')} |`);
  row('每座位阵亡次数', (s) => f2(perSeatGame(s, 'deaths')));
  row('每座位战斗 / 落败', (s) => `${f1(perSeatGame(s, 'fights'))} / ${f1(perSeatGame(s, 'losses'))}`);
  row('每座位花命运', (s) => f1(perSeatGame(s, 'fateSpent')));
  row('拿到护符的座位比例 / 平均轮数', (s) => { const [r, t] = tal(s); return `${pct(r)} / ${f1(t)}`; });
  row('到过中域的座位比例 / 平均轮数', (s) => { const [r, t] = tal(s, 'midRounds'); return `${pct(r)} / ${f1(t)}`; });
  row('进过内域的座位比例 / 平均轮数', (s) => { const [r, t] = tal(s, 'innerRounds'); return `${pct(r)} / ${f1(t)}`; });
  row('胜率<30%能回避却硬打（/100回合）', (s) => f2(per100(s, 'badFight')));
  row('1 命输面>50%还开打（/100回合）', (s) => f2(per100(s, 'lethalFight')));
  row('1 命走进输面>50%的敌人格（/100回合）', (s) => f2(per100(s, 'dangerMove')));
  row('A→B→A 来回走（/100回合）', (s) => f2(per100(s, 'osc')));
  row('回合结束原地不动（/100回合）', (s) => f1(per100(s, 'idle')));
  row('背包满还揣着没用的东西（/100回合）', (s) => f2(per100(s, 'junk')));
  row('有护符在内域的回合（每座位）', (s) => f1(perSeatGame(s, 'innerTurns')));
  return out;
}

// ---------------------------------------------------------------------
// 运行（--jobs 并行：拆成多个子进程，各跑一段种子，JSON 回传）
// ---------------------------------------------------------------------

const SUITE: { label: string; packs: string[]; variants?: string[]; ending?: string }[] = [
  { label: '基础版', packs: ['base'] },
  { label: '死神 + 术士任务', packs: ['base', 'reaper'], variants: ['reaper', 'quests'] },
  { label: '地下城', packs: ['base', 'dungeon'] },
  { label: '城市', packs: ['base', 'city'] },
  { label: '高地', packs: ['base', 'highland'] },
  { label: '林地', packs: ['base', 'woodland'] },
  { label: '龙', packs: ['base', 'dragon'] },
  { label: '大灾变', packs: ['base', 'cataclysm'] },
  { label: '全扩展 + 随机结局', packs: ['base', 'reaper', 'dungeon', 'frostmarch', 'city', 'highland', 'woodland', 'sacred_pool', 'blood_moon', 'firelands', 'harbinger', 'dragon', 'nether_realm', 'deep_realms', 'promo'], variants: ['reaper', 'quests'], ending: 'random' },
];

function baseCfg(): Cfg {
  return {
    games: Math.max(2, Math.round(Number(arg('games', '200')) / 2) * 2),
    seed: Number(arg('seed', '1')),
    seats: Number(arg('seats', '4')),
    packs: arg('packs', 'base').split(',').filter(Boolean),
    variants: arg('variants', '').split(',').filter(Boolean),
    ending: arg('ending', 'command'),
    a: arg('a', 'adventurer'),
    b: arg('b', 'baseline'),
    steps: Number(arg('steps', '20000')),
    off: arg('off', '').split(',').filter(Boolean),
    set: Object.fromEntries(arg('set', '').split(',').filter(Boolean).map((kv) => [kv.split('=')[0], Number(kv.split('=')[1])])),
  };
}

function runRange(cfg: Cfg, from: number, to: number): GameRec[] {
  const out: GameRec[] = [];
  for (let i = from; i < to; i++) {
    const seed = cfg.seed + (i >> 1);
    try {
      out.push(playOne(cfg, seed, (i & 1) === 1));
    } catch (e) {
      // 引擎报错（多半是 AI 走到了以前没人走过的分支）：记下种子，不计入统计
      console.error(`！seed ${seed}${(i & 1) === 1 ? '（换座）' : ''} 出错：${(e as Error).message}\n   ${(e as Error).stack?.split('\n').slice(1, 5).join('\n   ')}`);
    }
  }
  return out;
}

async function runParallel(cfg: Cfg, jobs: number): Promise<GameRec[]> {
  if (jobs <= 1) return runRange(cfg, 0, cfg.games);
  const self = fileURLToPath(import.meta.url);
  const per = Math.ceil(cfg.games / 2 / jobs) * 2;
  const parts: Promise<GameRec[]>[] = [];
  for (let from = 0; from < cfg.games; from += per) {
    const to = Math.min(cfg.games, from + per);
    parts.push(new Promise((res, rej) => {
      const child = spawn(process.execPath, [...process.execArgv, self, '--worker', `--from=${from}`, `--to=${to}`, `--cfg=${Buffer.from(JSON.stringify(cfg)).toString('base64')}`], { stdio: ['ignore', 'pipe', 'inherit'] });
      let buf = '';
      child.stdout.on('data', (x) => (buf += x));
      child.on('exit', (code, sig) => {
        if (code === 0) return res(JSON.parse(buf));
        // 子进程被系统杀掉（机器太忙、内存紧）：这一段在本进程里重跑
        console.error(`！子进程（第 ${from}–${to} 局）退出：${code ?? sig}，改在本进程重跑`);
        try {
          res(runRange(cfg, from, to));
        } catch (e) {
          rej(e);
        }
      });
    }));
  }
  return (await Promise.all(parts)).flat();
}

async function main() {
  if (flag('worker')) {
    const cfg = JSON.parse(Buffer.from(arg('cfg', ''), 'base64').toString()) as Cfg;
    process.stdout.write(JSON.stringify(runRange(cfg, Number(arg('from', '0')), Number(arg('to', '0')))));
    return;
  }
  const cfg = baseCfg();
  const jobs = Number(arg('jobs', '6'));
  const trace = arg('trace', '');
  if (trace) {
    const r = playOne(cfg, Number(trace), flag('swap'), true);
    console.log(JSON.stringify({ ...r, side: undefined }), '\n', JSON.stringify(r.side));
    return;
  }
  // --suite 跑全部组合；--only=城市,高地 只跑名字里含这些字的组合
  const only = arg('only', '').split(',').filter(Boolean);
  let list = flag('suite') || only.length ? SUITE.filter((x) => !only.length || only.some((k) => x.label.includes(k))).map((x) => ({ ...cfg, packs: x.packs, variants: x.variants ?? [], ending: x.ending ?? cfg.ending, label: x.label })) : [{ ...cfg, label: `${cfg.packs.join('+')} / ${cfg.ending}` }];
  // --sweep=参数:值1,值2 / --sweep=off:fight,move：同一组对局，逐个换参数或关掉某项改进
  const sweep = arg('sweep', '');
  if (sweep) {
    const [k, vals] = sweep.split(':');
    list = list.flatMap((c) => vals.split(',').map((v) => (k === 'off' ? { ...c, off: [...c.off, ...(v === '-' ? [] : [v])], label: `${c.label} off=${v}` } : { ...c, set: { ...c.set, [k]: Number(v) }, label: `${c.label} ${k}=${v}` })));
  }
  for (const c of list) {
    const t0 = Date.now();
    const recs = await runParallel(c, jobs);
    const out = summarize(c, recs, c.label);
    if (flag('brief')) console.log([out[0], out[3], out[4], out[5]].join('\n'));
    else console.log(out.join('\n'));
    console.log(`（用时 ${((Date.now() - t0) / 1000).toFixed(0)} 秒）\n`);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
