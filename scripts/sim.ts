// AI 自对弈冒烟：npx tsx scripts/sim.ts [局数] [人数]
import { Game, ENGINE_VERSION } from '../src/engine/game';
import { aiChoose } from '../src/ai';
import { DEFAULT_OPTIONS } from '../src/engine/types';
import { CARDS } from '../src/data';
import { alive, capacity, isCursed, objectLoad, protectedObj } from '../src/engine/stats';

const games = Number(process.argv[2] ?? 5);
const seats = Number(process.argv[3] ?? 4);
const reaper = process.argv.includes('--reaper');
const dungeon = process.argv.includes('--dungeon');
const frost = process.argv.includes('--frost');
const city = process.argv.includes('--city');
const highland = process.argv.includes('--highland');
const woodland = process.argv.includes('--woodland');
const sacred = process.argv.includes('--sacred');
const blood = process.argv.includes('--blood');
const fireOn = process.argv.includes('--fire');
const harb = process.argv.includes('--harbinger');
const drag = process.argv.includes('--dragon');
const nether = process.argv.includes('--nether');
const deep = process.argv.includes('--deep');
const promo = process.argv.includes('--promo');
const cata = process.argv.includes('--cataclysm');
const variantsArg = process.argv.find((a) => a.startsWith('--variants='))?.slice(11).split(',') ?? [];
const ending = process.argv.find((a) => a.startsWith('--ending='))?.slice(9) ?? 'command';
const MAX_STEPS = 60000;

const FAMILY = (deck: string) => (['adventure', 'dungeon', 'city', 'highland', 'woodland'].includes(deck) ? 'adv' : ['varthrax', 'cadorus', 'grilipus'].includes(deck) ? 'dragon' : deck);
const TRACKED = ['adv', 'harbinger', 'dragon', 'armoury', 'pet', 'emporium', 'potion', 'stables', 'wanted'];
const DEF = Object.fromEntries(CARDS.map((c) => [c.id, c]));

let lastIds: Record<string, number> = {};
let lastWhere: Record<string, string[]> = {};
function check(g: Game) {
  const s = g.s;
  // 牌数守恒：冒险牌（含地下城、城市牌）和各商店牌堆
  const dg = s.options.packs.includes('dungeon');
  const want: Record<string, number> = {};
  for (const c of CARDS) {
    if (!s.options.packs.includes(c.pack) || (c.needsBoard === 'dungeon' && !dg)) continue;
    const f = FAMILY(c.deck);
    if (TRACKED.includes(f)) want[f] = (want[f] ?? 0) + c.copies;
  }
  const have: Record<string, number> = {};
  const ids: Record<string, number> = {};
  const where: Record<string, string[]> = {};
  const add = (id: string) => {
    const d = DEF[id];
    if (!d) return;
    ids[id] = (ids[id] ?? 0) + 1;
    const f = FAMILY(d.deck);
    have[f] = (have[f] ?? 0) + 1;
  };
  const addInst = (c: { id: string; on?: { id: string }[]; held?: string[] }, w = '') => {
    add(c.id);
    (where[c.id] ??= []).push(w);
    for (const o of c.on ?? []) add(o.id);
    if (c.id === 'wanted_list') for (const h of c.held ?? []) add(h);
  };
  for (const id of [...s.adventure, ...s.advDiscard, ...s.dungeonDeck, ...s.dungeonDiscard, ...s.cityDiscard, ...Object.values(s.decks).flat(), ...((s.ext.posters as string[]) ?? []), ...((s.ext.lunar as string[]) ?? []), ...((s.ext.burnt as string[]) ?? [])]) add(id);
  for (const [k, v] of Object.entries(s.ext)) if (k.startsWith('sage') || k.startsWith('astro')) for (const id of [v].flat()) if (typeof id === 'string') add(id);
  for (const [sp, st] of Object.entries(s.spaces)) st.cards.forEach((c) => addInst(c, sp));
  for (const p of s.players) [...p.objects, ...p.followers, ...p.trophies].forEach((c) => addInst(c, p.name));
  for (const f of TRACKED) {
    if (f === 'wanted' && s.ending === 'end_assassins_guild') continue;
    if ((have[f] ?? 0) !== (want[f] ?? 0)) {
      const lost = Object.keys(lastIds).filter((id) => (ids[id] ?? 0) < lastIds[id]).map((id) => `${id}×${lastIds[id] - (ids[id] ?? 0)}（之前在 ${lastWhere[id]?.join('/') || '牌堆'}）`);
      throw new Error(`${f} 牌数不守恒：${have[f] ?? 0} ≠ ${want[f] ?? 0}；少了 ${lost.join('、')}`);
    }
  }
  lastIds = ids;
  lastWhere = where;
  const next = g.waiting.find((_, j) => g.answers[j] === undefined);
  for (const p of s.players) {
    if (objectLoad(p) > capacity(p) && p.objects.some((o) => !protectedObj(o) && !isCursed(o.id)) && next?.tag === 'turnMenu' && !(p.space === 'crown' && s.ending === 'end_thieves_guild')) throw new Error(`${p.name} 物品超出上限：${p.objects.length}`);
    if (alive(p) && p.lives <= 0) throw new Error(`${p.name} 生命为 ${p.lives} 却还活着`);
    if (p.gold < 0 || p.fate < 0) throw new Error(`${p.name} 金币或命运为负`);
  }
}

let totalTurns = 0;
let totalRounds = 0;
for (let i = 0; i < games; i++) {
  const seed = (Date.now() + i * 7919) | 0;
  const g = new Game({ seed, options: { ...DEFAULT_OPTIONS, packs: ['base', ...(reaper ? ['reaper'] : []), ...(dungeon ? ['dungeon'] : []), ...(frost ? ['frostmarch'] : []), ...(city ? ['city'] : []), ...(highland ? ['highland'] : []), ...(woodland ? ['woodland'] : []), ...(sacred ? ['sacred_pool'] : []), ...(blood ? ['blood_moon'] : []), ...(fireOn ? ['firelands'] : []), ...(harb ? ['harbinger'] : []), ...(drag ? ['dragon'] : []), ...(nether ? ['nether_realm'] : []), ...(deep ? ['deep_realms'] : []), ...(promo ? ['promo'] : []), ...(cata ? ['cataclysm'] : [])], variants: [...(reaper || frost ? ['reaper', 'quests'] : []), ...variantsArg], ending }, seats: Array.from({ length: seats }, (_, k) => ({ name: `AI${k + 1}`, ai: true })), v: ENGINE_VERSION });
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
  if (!g.over) console.log('  未结束的残局：', g.s.players.map((p) => `${p.name}/${p.char}@${p.space} 命${p.lives} 运${p.fate}${p.out ? ' 出局' : ''}`).join('；'), '\n  ', g.s.log.slice(-10).map((l) => l.t).join(' | '));
  totalTurns += g.s.turn;
  totalRounds += g.s.round;
  const w = g.s.winner != null ? g.s.players[g.s.winner] : null;
  console.log(`[${g.s.ending}] 第 ${i + 1} 局：${g.over ? `${w?.name}（${w?.char}）胜，${g.s.winReason}` : '未结束'}，${g.s.round} 轮 ${g.s.turn} 回合，${steps} 步，王冠到达：${g.s.crownReached}`);
}
console.log(`平均 ${Math.round(totalRounds / games)} 轮、${Math.round(totalTurns / games)} 回合`);
