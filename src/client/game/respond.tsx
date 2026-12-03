// 响应类询问的界面：自动应答、轻提示、托盘上方的说明条、设置面板。
// 判断逻辑在 autoskip.ts；这里只管状态和展示。单机和在线共用（在线时由客户端代为提交默认项）。
import { signal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { CHARACTER } from '../../data';
import type { Choice, Decision } from '../../engine/types';
import type { GameView } from '../../engine/view';
import { prefs, setPrefs } from '../store';
import { DEFAULT_ASK, LEVEL_HINT, LEVEL_NAME, WHY_TEXT, autoAnswer, autoSingle, burstSkippable, respCard, respEffect, respName, type AskLevel, type AskPrefs, type AutoPick, type SrcRule } from './autoskip';
import { hoverCard, hoverCardProps } from './Panels';
import type { GameSession, RespAhead } from './session';
import { whenIdle } from './fx/core';

/** 询问设置：档位与按来源的规则（prefs.ask）+ “只有一个选项时自动确认”（prefs.autoSingle） */
export const askPrefs = (): AskPrefs => ({ ...DEFAULT_ASK, ...prefs.value.ask, src: { ...prefs.value.ask?.src }, single: prefs.value.autoSingle !== false });

/** 存进 prefs.ask 的部分（single 另存在 prefs.autoSingle） */
const askOnly = ({ single: _s, ...a }: AskPrefs) => a;

export function setAskLevel(level: AskLevel) {
  setPrefs({ ask: askOnly({ ...askPrefs(), level }) });
}

/** 按来源设置；rule 为 null 时恢复成跟随档位 */
export function setSrcRule(src: string, rule: SrcRule | null) {
  const a = askPrefs();
  if (rule) a.src[src] = rule;
  else delete a.src[src];
  setPrefs({ ask: askOnly(a) });
}

/** 最近自动跳过的询问（本次打开页面期间，设置面板里能看到、能改回“总是问”） */
export const skipLog = signal<(AutoPick & { at: number; prompt: string })[]>([]);
/** 托盘角落的轻提示 */
export const skipNote = signal<{ text: string; why: string; at: number } | null>(null);
let noteTimer: ReturnType<typeof setTimeout> | undefined;

function noteSkip(a: AutoPick, d: Decision) {
  skipLog.value = [{ ...a, at: Date.now(), prompt: d.prompt }, ...skipLog.value].slice(0, 30);
  const prev = skipNote.value && Date.now() - skipNote.value.at < 2500 ? skipNote.value.text.replace(/^已自动跳过：/, '').split('、') : [];
  const names = [...new Set([...prev, a.name])].slice(-4);
  skipNote.value = { text: `已自动跳过：${names.join('、')}`, why: WHY_TEXT[a.why], at: Date.now() };
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => (skipNote.value = null), 4200);
}

/**
 * “全部跳过”和预先勾掉的来源：只对紧接着弹出的询问有效（中间没有别人做过选择：seq 连续），
 * 一旦出现主决策或别人插进来就作废
 */
let plan: { seat: number; seq: number; all: boolean; skip: Set<string> } | null = null;
/** 托盘上预先勾掉的后续询问（来源 → 跳过），给界面刷新用 */
export const planSkip = signal<Set<string>>(new Set());

function planPick(view: GameView, d: Decision): AutoPick | null {
  if (!plan || !d.resp || plan.seat !== d.seat || view.seq !== plan.seq + 1) return null;
  if (!burstSkippable(d)) return null;
  if (!plan.all && !plan.skip.has(d.resp.src)) return null;
  return { v: d.resp.def, name: respName(d.resp), src: d.resp.src, why: 'burst' };
}

/** 这个询问此刻会不会被自动应答（Board 据此不渲染托盘，避免闪一下） */
export function pendingAuto(view: GameView | null): AutoPick | null {
  const d = view?.decision;
  if (!view || !d || view.phase !== 'play') return null;
  return planPick(view, d) ?? autoAnswer(d, askPrefs()) ?? autoSingle(d, askPrefs());
}

/**
 * 自动应答：每个 seq 只提交一次。玩家自己在托盘上做出选择时调用 answered()，
 * 用来延续或结束“全部跳过”的计划
 */
export function useAutoResponder(session: GameSession, view: GameView | null, off = false) {
  const done = useRef('');
  // off：教学关每一步都要玩家亲手点，不自动应答
  const auto = off ? null : pendingAuto(view);
  useEffect(() => {
    if (!view || !auto) return;
    const d = view.decision!;
    const key = `${view.seq}:${d.seat}:${d.prompt}`;
    if (done.current === key) return;
    done.current = key;
    const v = auto.v;
    // 等这一步引起的掷骰 / 抽牌 / 战斗动画放完再提交，不在动画中途推进局面。
    // 推到下一轮事件循环：Board 的动画队列在同一次渲染的后面才排进去
    let cancel: (() => void) | undefined;
    let guard: ReturnType<typeof setInterval> | undefined;
    let fired = false;
    const fire = () => {
      if (fired) return;
      fired = true;
      clearInterval(guard);
      cancel?.();
      // 等的时候局面变了（悔棋、在线别人先动、服务器已按超时处理）：作废，交给新的这一步重新判断
      const cur = session.view.peek();
      if (!cur || cur.seq !== view.seq || cur.decision?.prompt !== d.prompt) {
        if (done.current === key) done.current = '';
        return;
      }
      // 唯一选项的代选不提示（日志和动画里看得到结果）
      if (auto.why !== 'single') noteSkip(auto, d);
      // 自动应答也算“紧接着”的一步：响应询问让计划顺延，主决策（唯一选项代选）结束计划
      if (plan && plan.seat === d.seat) answered(view, d);
      session.choose(v, { auto: true });
    };
    const t = setTimeout(() => {
      cancel = whenIdle(fire);
      // 在线限时：动画还没放完也要赶在服务器判超时之前提交（留 1.5 秒），
      // 否则服务器按超时处理，所有人都会看到“超时，默认不发动”
      if (!fired && session.deadline) guard = setInterval(() => {
        const dl = session.deadline!(d.seat);
        if (dl && Date.now() > dl - 1500) fire();
      }, 400);
    }, 0);
    return () => {
      clearTimeout(t);
      clearInterval(guard);
      cancel?.();
      // 还没提交就被打断（组件卸载、依赖变化）：允许重新安排
      if (done.current === key && session.view.peek()?.seq === view.seq) done.current = '';
    };
  }, [view?.seq, view?.decision?.prompt, auto?.v]);
  return auto;
}

/** 玩家在托盘上手动选择之后：主决策结束计划；响应询问则让计划顺延到下一步 */
export function answered(view: GameView, d: Decision) {
  if (!d.resp) {
    plan = null;
    planSkip.value = new Set();
  } else if (plan) plan.seq = view.seq;
}

/** 托盘上方的说明条：谁的回合、为什么问你、发动效果、后续还有几个、全部跳过 / 这类不再问 */
export function RespBar({ view, d, ahead, choose, onCard }: { view: GameView; d: Decision; ahead: RespAhead | null | undefined; choose: (v: Choice, meta?: { auto?: boolean }) => void; onCard: (id: string) => void }) {
  const r = d.resp!;
  const name = respName(r);
  const card = respCard(r);
  const eff = respEffect(r);
  const act = view.players[view.active];
  const others = d.seat !== view.active;
  const next = ahead && ahead.seq === view.seq ? ahead.list : [];
  const skipSet = planSkip.value;
  const charId = r.src.startsWith('char:') ? r.src.slice(5) : null;
  const hover = card ? hoverCardProps(card) : charId && CHARACTER[charId] ? {
    onMouseEnter: (e: MouseEvent) => { hoverCard.value = { id: charId, x: e.clientX, y: e.clientY, char: true }; },
    onMouseLeave: () => { hoverCard.value = null; },
  } : {};
  const startPlan = (all: boolean, skip: Set<string>) => {
    plan = { seat: d.seat, seq: view.seq, all, skip };
    planSkip.value = new Set(skip);
  };
  const skipAll = () => {
    startPlan(true, new Set(next.map((x) => x.src)));
    choose(r.def, { auto: true });
  };
  const toggle = (src: string) => {
    const s = new Set(skipSet);
    if (s.has(src)) s.delete(src);
    else s.add(src);
    startPlan(false, s);
  };
  const never = () => {
    setSrcRule(r.src, 'skip');
    plan = null;
    choose(r.def, { auto: true });
  };
  return (
    <div class="resp-bar">
      <span class="rb-who">
        {others && act ? <>⏳ <b>{act.name}</b>{act.char ? `（${CHARACTER[act.char]?.name}）` : ''} 的回合 · </> : '⚡ '}
        你的<a class="rb-src" {...hover} onClick={() => card && onCard(card)}>【{name}】</a>可以{others ? '响应' : '发动'}
      </span>
      {eff && <span class="rb-eff" title={eff}>{eff}</span>}
      {r.stakes === 'high' && <span class="rb-key" title="生死攸关：任何设置下都会问你">关键时刻</span>}
      {next.length > 0 && (
        <span class="rb-next" title="点名字可以预先勾掉：轮到它时直接跳过">
          还有 {next.length} 个可发动：
          {next.map((x) => <button class={`rb-chip ${skipSet.has(x.src) ? 'off' : ''}`} onClick={() => toggle(x.src)} title={x.prompt}>{x.name}</button>)}
        </span>
      )}
      <span class="rb-btns">
        {(next.length > 0 || view.me === null || ahead === undefined) && <button onClick={skipAll} title="这个以及紧接着弹出的可发动询问都选“不发动”（生死关头仍会问）">全部跳过</button>}
        {r.stakes !== 'high' && <button onClick={never} title={`以后不再问【${name}】（生死关头仍会问），可在 ⚙ 设置 → 游戏性 → 询问 里恢复`}>这类不再问</button>}
      </span>
    </div>
  );
}

/** 托盘角落的轻提示 */
export function SkipNote({ onOpen }: { onOpen: () => void }) {
  const n = skipNote.value;
  if (!n) return null;
  return (
    <div class="skip-note" key={n.at} title={`${n.why}。点这里修改设置`} onClick={onOpen}>
      {n.text}<small>（可在设置里更改）</small>
    </div>
  );
}

const RULE_NAME: Record<SrcRule, string> = { ask: '总是问', skip: '不再问' };

/** 询问设置（设置面板 → 游戏性）：全局档位、按来源设置、最近自动跳过的记录 */
export function AskSettings() {
  const a = askPrefs();
  const srcs = Object.entries(a.src);
  const recent = skipLog.value.filter((x, i, all) => all.findIndex((y) => y.src === x.src) === i).slice(0, 8);
  return (
    <div class="ask-set">
      <h4>可发动的卡牌 / 能力：什么时候问我</h4>
      {(['always', 'smart', 'min'] as AskLevel[]).map((lv) => (
        <label class={`as-lv ${a.level === lv ? 'on' : ''}`}>
          <input type="radio" name="ask-level" checked={a.level === lv} onChange={() => setAskLevel(lv)} />
          <b>{LEVEL_NAME[lv]}{lv === 'smart' ? '（默认）' : ''}</b>
          <small>{LEVEL_HINT[lv]}</small>
        </label>
      ))}
      <p class="as-note">生死关头（例如要失去最后一条生命）任何档位都会问你。</p>
      <h4>按卡牌 / 能力单独设置</h4>
      {srcs.length === 0 && <p class="as-empty">还没有。在询问托盘上点“这类不再问”，或在下面的记录里设置。</p>}
      {srcs.map(([src, rule]) => (
        <div class="as-row">
          <span {...(respCard({ src }) ? hoverCardProps(src) : {})}>{respName({ src })}</span>
          <button class={rule === 'ask' ? 'on' : ''} onClick={() => setSrcRule(src, 'ask')}>{RULE_NAME.ask}</button>
          <button class={rule === 'skip' ? 'on' : ''} onClick={() => setSrcRule(src, 'skip')}>{RULE_NAME.skip}</button>
          <button title="恢复成跟随档位" onClick={() => setSrcRule(src, null)}>↺</button>
        </div>
      ))}
      {recent.length > 0 && <>
        <h4>最近自动跳过</h4>
        {recent.map((x) => (
          <div class="as-row" title={`${x.prompt}\n原因：${WHY_TEXT[x.why]}`}>
            <span {...(respCard(x) ? hoverCardProps(x.src) : {})}>{x.name}<small> · {WHY_TEXT[x.why]}</small></span>
            {a.src[x.src] !== 'ask' && <button onClick={() => setSrcRule(x.src, 'ask')}>以后总是问</button>}
          </div>
        ))}
      </>}
    </div>
  );
}
