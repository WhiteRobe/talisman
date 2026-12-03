// 推荐选项（新手辅助）：拿 AI 对当前询问各选项的估值，最高的一项明显领先时挂一个“推荐”角标，并用一句话说明理由。
// 全部在本地、只用自己看得到的视图算（在线对局也一样），不影响对局；按视图序号缓存。
import { CARD, SPACE } from '../../data';
import type { Decision, GameState, Option } from '../../engine/types';
import type { GameView } from '../../engine/view';
import { aiScores } from '../../ai';
import { peekGame } from '../../engine/odds';
import { landingPreview, pct } from './landing';
import { prefs } from '../store';
import { chapterDone } from '../tutorial-script/progress';

/** 设置 → 游戏性 → 推荐选项：没设置过时，没走完教学关第一章的新手默认开，走完了默认关 */
export const recommendOn = () => prefs.value.recommend ?? !chapterDone('journey');

export interface Rec {
  /** 推荐的选项序号 */
  index: number;
  reason: string;
}

/** 估值领先多少才推荐（各类询问的估值尺度不同） */
const GAP: Partial<Record<Decision['tag'], number>> = { move: 0.35, encounter: 0.3, pvp: 0.3, drop: 0.25, reward: 0.25, take: 0.25, buy: 0.25 };
/** 不推荐的询问：选角色（看个人喜好）、开局加点 */
const SKIP = new Set<Decision['tag']>(['pickChar', 'bonus']);

const cache = new Map<string, Rec | null>();

export function recommend(view: GameView, d: Decision): Rec | null {
  if (view.me === null || d.seat !== view.me || SKIP.has(d.tag) || d.options.length < 2) return null;
  const key = `${view.seq}|${view.log.length}|${d.tag}|${d.prompt}|${d.options.length}`;
  if (cache.has(key)) return cache.get(key)!;
  let r: Rec | null = null;
  try {
    r = compute(view, d);
  } catch {
    r = null;
  }
  if (cache.size > 100) cache.clear();
  cache.set(key, r);
  return r;
}

const isEvade = (o: Option) => o.v === 'evade' || o.v.startsWith('evade:') || o.v === 'pay';

function compute(view: GameView, d: Decision): Rec | null {
  const me = view.players[d.seat];
  // 战斗前：开打还是回避，按胜率算
  if (d.tag === 'fight' && d.odds) {
    const ri = d.options.findIndex((o) => o.v === 'roll');
    const ev = d.options.map((o, i) => i);
    const ei = ev.filter((i) => isEvade(d.options[i]));
    if (ri < 0 || !ei.length) return null;
    const o = d.odds;
    const loss = me.lives <= 1 ? 3 : 1.2;
    const fight = o.win - o.lose * loss - (o.death ?? 0) * 3;
    const evade = d.options[ei[0]].v === 'pay' ? -0.1 : 0.05;
    if (Math.abs(fight - evade) < 0.3) return null;
    if (fight > evade) return { index: ri, reason: `胜率 ${pct(o.win)}${o.approx ? '（约）' : ''}，赢了能留作战利品` };
    return { index: ei[0], reason: `开打胜率只有 ${pct(o.win)}、负 ${pct(o.lose)}，${me.lives <= 1 ? '你只剩 1 条生命，' : ''}回避更稳` };
  }
  // 重掷攻击骰：重掷后和不重掷比
  if (d.odds?.kind === 'reroll' && d.odds.now) {
    const yi = d.options.findIndex((o) => o.v === 'yes');
    const ni = d.options.findIndex((o) => o.v === 'no');
    if (yi < 0 || ni < 0) return null;
    const val = (x: { win: number; lose: number }) => x.win - x.lose * (me.lives <= 1 ? 3 : 1.2);
    const gain = val(d.odds) - val(d.odds.now) - 0.15;
    const nowTxt = d.odds.now.win >= 1 ? '现在已经赢了' : d.odds.now.lose >= 1 ? '现在会落败' : d.odds.now.tie >= 1 ? '现在是平手' : '';
    if (gain >= 0.2) return { index: yi, reason: `重掷后胜率约 ${pct(d.odds.win)}${nowTxt ? `（${nowTxt}）` : ''}` };
    if (gain <= -0.2) return { index: ni, reason: `${nowTxt || '现在的结果不错'}，重掷反而可能更糟（重掷后胜率 ${pct(d.odds.win)}）` };
    return null;
  }
  // 回合菜单：掷骰移动几乎总是估值最高，每回合都挂角标只是噪音；只在生命不多、可以治疗时推荐
  if (d.tag === 'turnMenu') {
    const hi = d.options.findIndex((o) => o.label.includes('治疗'));
    return me.lives <= 2 && hi >= 0 ? { index: hi, reason: '生命不多了，先治疗' } : null;
  }
  const g = peekGame(view as unknown as GameState);
  const scores = aiScores(g, d);
  if (!scores || scores.some((x) => !Number.isFinite(x))) return null;
  const order = scores.map((v, i) => [v, i] as const).sort((a, b) => b[0] - a[0]);
  const [top, i] = order[0];
  const gap = top - order[1][0];
  if (gap < (GAP[d.tag] ?? 0.25)) return null;
  return { index: i, reason: reasonFor(view, d, d.options[i]) };
}

/** 从估值的来源归纳一句理由；归纳不出来就给通用说明 */
function reasonFor(view: GameView, d: Decision, o: Option): string {
  const me = view.players[d.seat];
  if (o.odds) return `胜率 ${pct(o.odds.win)}${o.odds.approx ? '（约）' : ''}${d.tag === 'pvp' || d.tag === 'encounter' ? '，打赢可以拿他的东西或让他失去生命' : ''}`;
  if (d.tag === 'move') {
    if (o.v === 'portal') return '属性够高、带着护符：试着打开威能之门进内域';
    const sp = SPACE[o.v];
    if (sp) {
      const l = landingPreview(view, d.seat, o.v, { bridge: !!o.hint?.includes('经哨兵桥过河') });
      const tali = l?.items.find((x) => x.icon === '✪');
      if (tali) return '这格有护符可拿';
      const fight = l?.items.find((x) => x.icon === '⚔' || x.icon === '✦');
      const loot = l?.items.find((x) => x.icon === '✚');
      if (loot && l?.risk === 'safe') return loot.text.replace(/^可以拿：/, '这格可以拿 ');
      if (fight && l?.risk === 'safe') {
        const m = fight.text.match(/胜 (\d+%|>99%)/);
        return m ? `胜率 ${m[1]}，赢了能拿战利品` : '这里的敌人打得过，赢了能拿战利品';
      }
      if (l?.items.some((x) => x.good && /治|补满/.test(x.text)) && me.lives < 4) return `${sp.name}可以治伤`;
      if (o.hint?.includes('经哨兵桥过河')) return '过河去中域：你的力量够打哨兵';
      if (sp.region === 'inner' || o.v === 'crown') return '朝谕令王冠前进';
      if (l?.risk === 'safe') return '这一格没有看得见的危险，按 AI 的估值也最划算';
    }
    return '按 AI 的估值，这一格最划算';
  }
  if (d.tag === 'drop') return '留下更有用的，丢掉这件价值最低的';
  if (d.tag === 'reward' || d.tag === 'take') {
    const id = o.label.match(/【(.+?)】/)?.[1];
    if (id && /护符/.test(id)) return '护符是进烈焰谷的必需品';
    return '这一项对你最有用';
  }
  if (d.tag === 'turnMenu' && o.label.includes('治疗')) return '生命不多了，先治疗';
  if (d.tag === 'buy') {
    const c = CARD[o.v];
    return c ? `【${c.name}】现在最划算` : '这一项现在最划算';
  }
  return '按 AI 的估值，这一项明显更划算';
}
