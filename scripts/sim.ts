// AI 自对弈冒烟：npx tsx scripts/sim.ts [局数] [人数]
import { Game } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS } from '../src/engine/types';
import { CARDS } from '../src/data';
import { alive, capacity, objectLoad } from '../src/engine/stats';

const games = Number(process.argv[2] ?? 5);
const seats = Number(process.argv[3] ?? 4);
const reaper = process.argv.includes('--reaper');
const dungeon = process.argv.includes('--dungeon');
const frost = process.argv.includes('--frost');
const ending = process.argv.find((a) => a.startsWith('--ending='))?.slice(9) ?? 'command';
const MAX_STEPS = 60000;

function check(g: Game) {
  const s = g.s;
  // 牌数守恒：冒险牌
  const dg = s.options.packs.includes('dungeon');
  const counted = (c: typeof CARDS[number]) => s.options.packs.includes(c.pack) && (c.deck === 'dungeon' || (c.deck === 'adventure' && (dg || c.needsBoard !== 'dungeon')));
  const adv = CARDS.filter(counted).reduce((a, c) => a + c.copies, 0);
  let n = s.adventure.length + s.advDiscard.length + s.dungeonDeck.length + s.dungeonDiscard.length;
  const isAdv = (id: string) => { const d = CARDS.find((c) => c.id === id); return !!d && (d.deck === 'adventure' || d.deck === 'dungeon'); };
  for (const st of Object.values(s.spaces)) n += st.cards.filter((c) => isAdv(c.id)).length;
  for (const p of s.players) n += [...p.objects, ...p.followers, ...p.trophies].filter((c) => isAdv(c.id)).length;
  if (n !== adv) throw new Error(`冒险牌数不守恒：${n} ≠ ${adv}`);
  const next = g.waiting.find((_, j) => g.answers[j] === undefined);
  for (const p of s.players) {
    if (objectLoad(p) > capacity(p) && next?.tag === 'turnMenu') throw new Error(`${p.name} 物品超出上限：${p.objects.length}`);
    if (alive(p) && p.lives <= 0) throw new Error(`${p.name} 生命为 ${p.lives} 却还活着`);
    if (p.gold < 0 || p.fate < 0) throw new Error(`${p.name} 金币或命运为负`);
  }
}

let totalTurns = 0;
let totalRounds = 0;
for (let i = 0; i < games; i++) {
  const seed = (Date.now() + i * 7919) | 0;
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs: ['base', ...(reaper ? ['reaper'] : []), ...(dungeon ? ['dungeon'] : []), ...(frost ? ['frostmarch'] : [])], variants: reaper || frost ? ['reaper', 'quests'] : [], ending }, seats: Array.from({ length: seats }, (_, k) => ({ name: `AI${k + 1}`, ai: true })) });
  let steps = 0;
  try {
    while (!g.over && steps < MAX_STEPS) {
      const d = g.waiting.find((_, j) => g.answers[j] === undefined);
      if (!d) throw new Error('卡死：没有待决选择');
      const err = g.submit(d.seat, aiChoose(g, d));
      if (err) throw new Error(err);
      steps++;
      check(g);
    }
    check(g);
  } catch (e) {
    console.error(`第 ${i + 1} 局（seed ${seed}）第 ${steps} 步出错：`, e);
    console.error(g.s.log.slice(-12).map((l) => l.t).join('\n'));
    console.error('待决：', JSON.stringify(g.waiting.map((d) => [d.seat, d.tag, d.prompt])));
    process.exit(1);
  }
  totalTurns += g.s.turn;
  totalRounds += g.s.round;
  const w = g.s.winner != null ? g.s.players[g.s.winner] : null;
  console.log(`[${g.s.ending}] 第 ${i + 1} 局：${g.over ? `${w?.name}（${w?.char}）胜，${g.s.winReason}` : '未结束'}，${g.s.round} 轮 ${g.s.turn} 回合，${steps} 步，王冠到达：${g.s.crownReached}`);
}
console.log(`平均 ${Math.round(totalRounds / games)} 轮、${Math.round(totalTurns / games)} 回合`);
