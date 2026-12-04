// 按结局统计“无人获胜 / 超出步数”：AI（冒险者）四人自对弈，单进程顺序跑。
//
//   npx tsx scripts/ending-stats.ts [--games=200] [--seed=1] [--seats=4] [--packs=全扩展] [--variants=reaper,quests] [--ending=random]
//        [--steps=20000] [--no-overlay] [--drop=harbinger] [--by=base] [--off=doom] [--set=doomAt=3] [--stack]
//
// 默认是 ai-bench 的“全扩展 + 随机结局”组合。开着龙扩展时结局一律被龙王覆盖（s.ending = dragon_overlay），
// 原本抽到的结局记在 s.ext.baseEnding；--by=base 按原结局分组，--no-overlay 加上 dragonNoOverlay 变体让随机结局真正生效。
// --drop=a,b 从扩展里去掉几个，看僵局是不是它们引起的。
// 最后汇总每张预兆因为什么被弃掉（先驱者的末日倒计时）。出错的局打印种子和消息（--stack 打印调用栈），超出步数的局打印最后几条日志。
import { Game, ENGINE_VERSION } from '../src/engine/game';
import { aiChoose, aiTuning } from '../src/ai';
import { REG } from '../src/engine/registry';
import { DEFAULT_OPTIONS } from '../src/engine/types';

const arg = (k: string, def: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? def;
const flag = (k: string) => process.argv.includes(`--${k}`);
const ALL = 'base,reaper,dungeon,frostmarch,city,highland,woodland,sacred_pool,blood_moon,firelands,harbinger,dragon,nether_realm,deep_realms,promo';

const games = Number(arg('games', '200'));
const seed0 = Number(arg('seed', '1'));
const seats = Number(arg('seats', '4'));
const drop = arg('drop', '').split(',').filter(Boolean);
const packs = arg('packs', ALL).split(',').filter((x) => x && !drop.includes(x));
const variants = [...arg('variants', 'reaper,quests').split(',').filter(Boolean), ...(flag('no-overlay') ? ['dragonNoOverlay'] : [])];
const ending = arg('ending', 'random');
const maxSteps = Number(arg('steps', '20000'));
const byBase = arg('by', '') === 'base';
aiTuning.off = new Set(arg('off', '').split(',').filter(Boolean));
aiTuning.p = Object.fromEntries(arg('set', '').split(',').filter(Boolean).map((kv) => [kv.split('=')[0], Number(kv.split('=')[1])]));

interface Rec { ending: string; base: string; winner: number | null; capped: boolean; rounds: number; reason: string; crown: boolean; out: number; err?: string }
const recs: Rec[] = [];
/** 预兆被弃掉的原因：全部局 / 末日降临（无人获胜）的局 */
const whyAll = new Map<string, number>();
const whyDoom = new Map<string, number>();
const t0 = Date.now();
for (let i = 0; i < games; i++) {
  const seed = seed0 + i;
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs, variants, ending }, seats: Array.from({ length: seats }, (_, k) => ({ name: `AI${k}`, ai: true })), v: ENGINE_VERSION });
  g.aiRandom = (() => {
    let a = (seed * 2654435761) >>> 0;
    return () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296);
  })();
  let steps = 0;
  let err: string | undefined;
  try {
    while (!g.over && steps < maxSteps) {
      const d = g.waiting.find((_, j) => g.answers[j] === undefined);
      if (!d) throw new Error('卡死：没有待决选择');
      if (g.submit(d.seat, aiChoose(g, d))) g.submit(d.seat, d.options[0].v);
      steps++;
    }
  } catch (e) {
    err = (e as Error).message;
    if (flag('stack')) console.error((e as Error).stack);
  }
  const s = g.s;
  for (const e of s.log) {
    const m = /预兆【.*?】被弃掉了（(.*?)）/.exec(e.t);
    if (m) whyAll.set(m[1], (whyAll.get(m[1]) ?? 0) + 1);
    if (m && !g.over) continue;
    if (m && s.winner == null) whyDoom.set(m[1], (whyDoom.get(m[1]) ?? 0) + 1);
  }
  recs.push({
    ending: s.ending, base: String(s.ext.baseEnding ?? s.ending), winner: s.winner ?? null, capped: !g.over, rounds: s.round,
    reason: g.over ? (s.winReason ?? '') : '（超出步数）', crown: s.crownReached, out: s.players.filter((p) => p.out).length, err,
  });
  if (err) console.error(`seed ${seed} 出错：${err}`);
  else if (!g.over) console.error(`seed ${seed} 超出步数（第 ${s.round} 轮）：${s.log.slice(-6).map((e) => e.t).join(' / ')}`);
}

const pct = (k: number, n: number) => (n ? `${((100 * k) / n).toFixed(0)}%` : '-');
const key = (r: Rec) => (byBase ? r.base : r.ending);
const groups = [...new Set(recs.map(key))].sort((a, b) => recs.filter((r) => key(r) === b).length - recs.filter((r) => key(r) === a).length);
console.log(`${games} 局，${seats} 人，packs=${packs.join('+')}，variants=${variants.join('+')}，ending=${ending}${aiTuning.off.size ? `，关掉 ${[...aiTuning.off]}` : ''}${Object.keys(aiTuning.p).length ? `，参数 ${JSON.stringify(aiTuning.p)}` : ''}，分组=${byBase ? '原结局' : 's.ending'}（${((Date.now() - t0) / 1000).toFixed(0)} 秒）\n`);
console.log('| 结局 | 局数 | 无人获胜 | 超出步数 | 有人登顶 | 平均轮数 | 主要结束原因 |');
console.log('|---|---|---|---|---|---|---|');
for (const e of [...groups, '（合计）']) {
  const rs = e === '（合计）' ? recs : recs.filter((r) => key(r) === e);
  const nowin = rs.filter((r) => !r.capped && r.winner === null).length;
  const capped = rs.filter((r) => r.capped).length;
  const reasons = new Map<string, number>();
  for (const r of rs) reasons.set(r.winner === null && !r.capped ? `✗${r.reason}` : r.reason, (reasons.get(r.winner === null && !r.capped ? `✗${r.reason}` : r.reason) ?? 0) + 1);
  const top = [...reasons].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k} ×${n}`).join('；');
  const name = REG.ending[e]?.name ? `${REG.ending[e].name}（${e}）` : e;
  console.log(`| ${name} | ${rs.length} | ${nowin}（${pct(nowin, rs.length)}） | ${capped}（${pct(capped, rs.length)}） | ${pct(rs.filter((r) => r.crown).length, rs.length)} | ${(rs.reduce((a, r) => a + r.rounds, 0) / Math.max(1, rs.length)).toFixed(0)} | ${top} |`);
}
if (whyAll.size) {
  const fmt = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join('，');
  console.log(`\n预兆被弃掉的原因（全部局，每局平均 ${([...whyAll.values()].reduce((a, b) => a + b, 0) / games).toFixed(1)} 张）：${fmt(whyAll)}`);
  console.log(`其中末日降临的局：${fmt(whyDoom)}`);
}
