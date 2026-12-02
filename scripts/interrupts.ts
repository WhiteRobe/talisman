// 打断次数统计：座位 0 当作真人（由 AI 代选），按客户端的自动跳过档位数一数他被问了多少次。
// npx tsx scripts/interrupts.ts [局数] [--packs=base,blood_moon,...] [--rounds=12]
import { Game, ENGINE_VERSION } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS, type Decision } from '../src/engine/types';
import { autoAnswer, autoSingle, respName, type AskLevel } from '../src/client/game/autoskip';

const games = Number(process.argv[2] ?? 20);
const packs = process.argv.find((a) => a.startsWith('--packs='))?.slice(8).split(',') ?? ['base', 'blood_moon', 'sacred_pool', 'cataclysm', 'woodland', 'firelands', 'reaper', 'frostmarch'];
const rounds = Number(process.argv.find((a) => a.startsWith('--rounds='))?.slice(9) ?? 12);
const variants = packs.includes('sacred_pool') ? ['rewards'] : [];

interface Tally { shown: number; resp: number; respOther: number; auto: number; single: number; chains: number; chainLen: number; rounds: number; bySrc: Record<string, number>; main: Record<string, number> }

const verbose = process.argv.includes('-v');

function run(level: AskLevel | 'before', seed: number): Tally {
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs: ['base', ...packs.filter((p) => p !== 'base')], variants }, seats: [0, 1, 2, 3].map((i) => ({ name: `P${i}`, ai: i > 0 })), v: ENGINE_VERSION });
  // AI 的随机性也固定下来，可复现
  let x = seed >>> 0 || 1;
  g.aiRandom = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296);
  const t: Tally = { shown: 0, resp: 0, respOther: 0, auto: 0, single: 0, chains: 0, chainLen: 0, rounds: 0, bySrc: {}, main: {} };
  let steps = 0;
  // 连续弹给真人的响应询问（中间没有别人插进来）：合并展示的潜力
  let run = 0;
  while (!g.over && g.s.round <= rounds && steps++ < 40000) {
    const i = g.waiting.findIndex((_, j) => g.answers[j] === undefined);
    if (i < 0) break;
    const d: Decision = g.waiting[i];
    if (d.seat !== 0) {
      if (run > 1) { t.chains++; t.chainLen += run; }
      run = 0;
      g.submit(d.seat, aiChoose(g, d));
      continue;
    }
    const auto = level === 'before' ? null : autoAnswer(d, { level, src: {} }) ?? autoSingle(d, { level, src: {} });
    if (auto) {
      t.auto++;
      g.submit(0, auto.v);
      continue;
    }
    t.shown++;
    if (d.options.length === 1) t.single++;
    if (d.resp) {
      t.resp++;
      run++;
      if (g.s.active !== 0) t.respOther++;
      const n = respName(d.resp);
      t.bySrc[n] = (t.bySrc[n] ?? 0) + 1;
      if (process.argv.includes('-r') && level === 'smart') console.log(`  · ${n}${d.resp.stakes ? `[${d.resp.stakes}]` : ''}：${d.prompt} → ${d.options.map((o) => `${o.v === d.resp!.def ? '*' : ''}${o.label}(${o.rate?.toFixed(2) ?? '?'})`).join(' / ')}`);
    } else {
      const k = `${d.tag}${d.options.length === 1 ? '(单选)' : ''}：${d.prompt.replace(/[0-9０-９、，]+/g, '#').slice(0, 30)}`;
      t.main[k] = (t.main[k] ?? 0) + 1;
      if (run > 1) { t.chains++; t.chainLen += run; }
      run = 0;
    }
    g.submit(0, aiChoose(g, d));
  }
  t.rounds = Math.min(g.s.round, rounds);
  return t;
}

// before：改动前（所有询问都弹给真人）；always 档和它一样，不重复跑
const modes: (AskLevel | 'before')[] = ['before', 'smart', 'min'];
console.log(`扩展：${packs.join(', ')}；${games} 局 × 前 ${rounds} 轮；4 人，座位 0 当作真人`);
for (const m of modes) {
  const sum: Tally = { shown: 0, resp: 0, respOther: 0, auto: 0, single: 0, chains: 0, chainLen: 0, rounds: 0, bySrc: {}, main: {} };
  for (let s = 1; s <= games; s++) {
    const t = run(m, s * 7919);
    for (const k of ['shown', 'resp', 'respOther', 'auto', 'single', 'chains', 'chainLen', 'rounds'] as const) sum[k] += t[k];
    for (const [k, v] of Object.entries(t.bySrc)) sum.bySrc[k] = (sum.bySrc[k] ?? 0) + v;
    for (const [k, v] of Object.entries(t.main)) sum.main[k] = (sum.main[k] ?? 0) + v;
  }
  const per = (x: number) => (x / sum.rounds).toFixed(2);
  console.log(`\n[${m}] 每轮：弹给真人 ${per(sum.shown)} 次（其中响应询问 ${per(sum.resp)}，别人回合里的响应 ${per(sum.respOther)}，单选项 ${per(sum.single)}）；自动应答 ${per(sum.auto)}；`
    + `连串响应 ${sum.chains} 串共 ${sum.chainLen} 个；总计 ${sum.shown} 次 / ${sum.rounds} 轮`);
  const top = Object.entries(sum.bySrc).sort((a, b) => b[1] - a[1]).slice(0, 10);
  if (top.length) console.log('  最常问的响应：' + top.map(([k, v]) => `${k} ${v}`).join('，'));
  if (verbose) for (const [k, v] of Object.entries(sum.main).sort((a, b) => b[1] - a[1]).slice(0, 40)) console.log(`    ${v}\t${k}`);
}
