import { signal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { CARD, CHARACTER, SPACE } from '../../data';
import type { GameView, PlayerView } from '../../engine/view';
import { type GameState, type LogEntry } from '../../engine/types';
import { AlignBadge, EffectLine } from './Glyphs';
import { spaceAt } from '../../engine/stats';
import { SEAT_COLORS, cardArt, charArt, hasCardArt, hideOnError, hasCharArt } from '../art';
import { questText } from '../../engine/encounter';
import { CardView } from './CardView';

/** 只用视图数据估算力量 / 技巧（不含战斗时的武器加成） */
function stats(p: PlayerView, view: GameView) {
  const c = p.char ? CHARACTER[p.char] : null;
  if (!c) return { str: 0, craft: 0 };
  if (p.toad) return { str: 1 + p.tStr, craft: 1 + p.tCraft };
  const magic = view.destroyMagic === null;
  let str = c.str + p.str + p.potion;
  let craft = c.craft + p.craft;
  for (const f of p.followers) {
    if (f.id === 'unicorn') { str++; craft++; }
    if (f.id === 'maiden') craft += 2;
  }
  for (const o of p.objects) {
    const k = o.id.replace(/^p_/, '');
    if (!magic && CARD[o.id]?.type === 'magic') continue;
    if (k === 'magic_belt') str++;
    if (k === 'ring') { str++; craft++; }
    if (k === 'holy_grail') craft++;
    if (k === 'solomons_crown') craft += 2;
  }
  return { str, craft };
}

/** 悬停预览卡牌：鼠标停在物品 / 法术 / 日志里的牌名上就浮出卡面（Board 里渲染 HoverCard） */
export const hoverCard = signal<{ id: string; x: number; y: number; char?: boolean; space?: boolean } | null>(null);
export const hoverCardProps = (id: string) => ({
  onMouseEnter: (e: MouseEvent) => { if (CARD[id]) hoverCard.value = { id, x: e.clientX, y: e.clientY }; },
  onMouseMove: (e: MouseEvent) => { if (hoverCard.value?.id === id) hoverCard.value = { id, x: e.clientX, y: e.clientY }; },
  onMouseLeave: () => { if (hoverCard.value?.id === id) hoverCard.value = null; },
});

/** 悬停预览格子说明（日志里的地点名） */
export const hoverSpaceProps = (id: string) => ({
  onMouseEnter: (e: MouseEvent) => { hoverCard.value = { id, x: e.clientX, y: e.clientY, space: true }; },
  onMouseMove: (e: MouseEvent) => { if (hoverCard.value?.id === id) hoverCard.value = { id, x: e.clientX, y: e.clientY, space: true }; },
  onMouseLeave: () => { if (hoverCard.value?.id === id) hoverCard.value = null; },
});

/** 悬停预览角色卡（头像） */
export const hoverCharProps = (id: string) => ({
  onMouseEnter: (e: MouseEvent) => { if (CHARACTER[id]) hoverCard.value = { id, x: e.clientX, y: e.clientY, char: true }; },
  onMouseMove: (e: MouseEvent) => { if (hoverCard.value?.id === id) hoverCard.value = { id, x: e.clientX, y: e.clientY, char: true }; },
  onMouseLeave: () => { if (hoverCard.value?.id === id) hoverCard.value = null; },
});

const TOKEN_ZH: Record<string, string> = { growthRed: '生长（红）', growthBlue: '生长（蓝）', portal: '传送门', hidden: '隐秘小径', spider: '蜘蛛', totem: '图腾之灵', scale_varthrax: '瓦斯拉克斯龙鳞', scale_cadorus: '卡多鲁斯龙鳞', scale_grilipus: '格里利普斯龙鳞', nether: '冥界猎物', wonder: '奇迹' };

export function PlayerCard({ p, view, onCard, onChar }: { p: PlayerView; view: GameView; onCard: (id: string) => void; onChar?: (id: string) => void }) {
  const c = p.char ? CHARACTER[p.char] : null;
  const st = stats(p, view);
  const active = view.active === p.seat;
  const trophyStr = p.trophies.reduce((a, t) => a + (CARD[t.id]?.str ?? 0), 0);
  const trophyCraft = p.trophies.reduce((a, t) => a + (CARD[t.id]?.craft ?? 0), 0);
  return (
    <div class={`pcard ${active ? 'pc-active' : ''} ${p.out ? 'pc-out' : ''}`} style={{ '--seat': SEAT_COLORS[p.seat] } as never}>
      <div class="pc-top">
        <div class="pc-ava" {...(c ? hoverCharProps(c.id) : {})} onClick={() => c && onChar?.(c.id)}>{c && hasCharArt(c.id) ? <img src={charArt(c.id, true)} alt="" onError={hideOnError} /> : <span class="pc-ava-fb">{c ? c.name.slice(0, 1) : '？'}</span>}{p.toad > 0 && <span class="pc-toad">🐸</span>}</div>
        <div class="pc-name">
          <b>{p.name}{view.me === p.seat && <span class="you">（你）</span>}</b>
          <span class="muted">{p.out ? '已出局' : c ? <>{c.name} <AlignBadge a={p.align} small /></> : view.phase === 'setup' ? '正在选择角色' : '阵亡，等待新角色'}</span>
          {c && <span class="muted pc-where">📍{spaceAt(view as unknown as GameState, p.space)?.name}</span>}
        </div>
      </div>
      {c && (
        <>
          <div class="pc-stats2">
            <div class="stat s-str" title={`力量：角色本来 ${c.str}，后来攒了 ${p.toad ? p.tStr : p.str}，再加上物品、随从的加成`}><i>⚔</i><b>{st.str}</b><small>力量</small></div>
            <div class="stat s-craft" title={`技巧：角色本来 ${c.craft}，后来攒了 ${p.toad ? p.tCraft : p.craft}，再加上物品、随从的加成`}><i>✦</i><b>{st.craft}</b><small>技巧</small></div>
            <div class="stat s-fate" title={`命运：花 1 点可以重掷一次骰子，开局 ${c.fate} 点`}>
              <i>★</i>
              {view.options.packs.includes('woodland')
                ? <b><span title="光明命运">☀{p.fate - Math.min(p.dark ?? 0, p.fate)}</span><span title="黑暗命运"> ☾{Math.min(p.dark ?? 0, p.fate)}</span></b>
                : <b>{p.fate}</b>}
              <small>命运</small>
            </div>
            <div class="stat s-gold" title="金币"><i>●</i><b>{p.gold}</b><small>金币</small></div>
            <div class="stat s-life" title={`还剩 ${p.lives} 条命，正常上限 ${c.life} 条`}>
              <i>♥</i><b>{p.lives}<span class="of">/{c.life}</span></b>
              <span class="hp">{Array.from({ length: Math.max(p.lives, c.life) }, (_, i) => <span class={i < p.lives ? (i < c.life ? 'on' : 'extra') : ''} />)}</span>
            </div>
          </div>
          <div class="pc-flags">
            {p.toad > 0 && <span class="flag bad">蟾蜍 {p.toad}</span>}
            {p.miss > 0 && <span class="flag bad">失去 {p.miss} 回合</span>}
            {p.enslaved && <span class="flag bad">被奴役</span>}
            {p.quest && <span class="flag">任务：{questText(p.quest.id)}</span>}
            {p.next === 'teleport' && <span class="flag">巫师传送</span>}
            {p.next === 'ferry' && <span class="flag">船夫摆渡</span>}
            {p.ferry && <span class="flag">可渡河</span>}
            {!!p.slow && <span class="flag bad">迟缓 {p.slow}</span>}
            {p.space === 'c30' && <span class="flag bad">在监狱里</span>}
            {!!view.ext[`lycan${p.seat}`] && <span class="flag bad" title={CARD.lycanthrope?.text}>狼化者</span>}
            {(p.rewards ?? []).map((r) => <span class="flag" {...hoverCardProps(r)} onClick={() => onCard(r)}>奖励：{CARD[r]?.name}</span>)}
            {p.path && <span class="flag" {...hoverCardProps(p.path)} onClick={() => onCard(p.path!)}>路途：{CARD[p.path]?.name}</span>}
            {(p.destinies ?? []).map((d) => <span class="flag" {...hoverCardProps(d)} onClick={() => onCard(d)}>天命：{CARD[d]?.name}</span>)}
            {p.tokens && Object.entries(p.tokens).filter(([, n]) => n > 0).map(([k, n]) => <span class="flag">{TOKEN_ZH[k] ?? k} {n}</span>)}
            {p.next === 'wharf' && <span class="flag">码头坐船</span>}
            {!!view.ext[`bounty${p.seat}`] && <span class="flag">已领赏通缉令 {String(view.ext[`bounty${p.seat}`])}</span>}
            {p.char === 'elementalist' && !!view.ext[`elem${p.seat}`] && <span class="flag">元素之力：{view.ext[`elem${p.seat}`] === 'str' ? '力量' : '技巧'} +4</span>}
            {!!view.ext[`sage${p.seat}`] && <span class="flag" title={view.ext[`sage${p.seat}`] !== '?' ? CARD[view.ext[`sage${p.seat}`] as string]?.name : undefined}>扣着一张城市牌</span>}
            {Array.isArray(view.ext[`gifts${p.seat}`]) && (view.ext[`gifts${p.seat}`] as { id: string }[]).length > 0 && <span class="flag" title={(view.ext[`gifts${p.seat}`] as { id: string }[]).map((c) => CARD[c.id]?.name ?? '？').join('、')}>神赐 {(view.ext[`gifts${p.seat}`] as unknown[]).length}</span>}
            {view.ext.harbinger === p.space && <span class="flag bad">和先驱者在同一格</span>}
            {(trophyStr > 0 || trophyCraft > 0) && <span class="flag">战利品 力{trophyStr} 技{trophyCraft}</span>}
          </div>
          <div class="pc-items">
            {[...p.objects, ...p.followers].map((o) => (
              <button class={`chip ${CARD[o.id]?.type === 'follower' ? 'chip-f' : ''}`} {...hoverCardProps(o.id)} onClick={() => onCard(o.id)}>
                {hasCardArt(o.id) && <img src={cardArt(o.id, true)} alt="" onError={hideOnError} />}
                <span>{CARD[o.id]?.name}</span>
              </button>
            ))}
            {p.spells.map((o) => (
              <button class="chip chip-s" {...hoverCardProps(o.id)} onClick={() => onCard(o.id)}><span>✦ {CARD[o.id]?.name}</span></button>
            ))}
            {p.spellCount > p.spells.length && <span class="chip chip-s"><span>✦ 法术 ×{p.spellCount - p.spells.length}</span></span>}
          </div>
        </>
      )}
    </div>
  );
}

const SEAT_TEXT = (e: LogEntry) => (e.seat !== undefined ? { color: SEAT_COLORS[e.seat] } : undefined);

/** 日志里要标出来的名字：玩家、角色、地点、【牌名】。按长度从长到短匹配，免得“城市”吃掉“城市大门” */
type Ent = { kind: 'player' | 'char' | 'space' | 'card'; id: string; seat?: number };
const CARD_BY_NAME = new Map<string, string>();
for (const [id, c] of Object.entries(CARD)) if (!CARD_BY_NAME.has(c.name)) CARD_BY_NAME.set(c.name, id);
const BASE_ENTS = new Map<string, Ent>();
for (const [id, c] of Object.entries(CHARACTER)) if (c.name.length > 1) BASE_ENTS.set(c.name, { kind: 'char', id });
for (const [id, sp] of Object.entries(SPACE)) if (sp.name.length > 1 && !BASE_ENTS.has(sp.name)) BASE_ENTS.set(sp.name, { kind: 'space', id });
const escRe = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function useEntities(players: PlayerView[]) {
  const key = players.map((p) => `${p.name}:${p.char}`).join('|');
  const ref = useRef<{ key: string; map: Map<string, Ent>; re: RegExp } | null>(null);
  if (!ref.current || ref.current.key !== key) {
    const map = new Map(BASE_ENTS);
    for (const p of players) if (p.name.length > 1) map.set(p.name, { kind: 'player', id: p.char ?? '', seat: p.seat });
    const names = [...map.keys()].sort((a, b) => b.length - a.length).map(escRe);
    ref.current = { key, map, re: new RegExp(`【[^】]+】|${names.join('|')}`, 'g') };
  }
  return ref.current;
}

function richLog(t: string, ents: { map: Map<string, Ent>; re: RegExp }) {
  const out: preact.ComponentChildren[] = [];
  let last = 0;
  for (const m of t.matchAll(ents.re)) {
    const w = m[0];
    const i = m.index ?? 0;
    let ent: Ent | undefined;
    if (w.startsWith('【')) {
      const id = CARD_BY_NAME.get(w.slice(1, -1));
      if (id) ent = { kind: 'card', id };
    } else ent = ents.map.get(w);
    if (!ent) continue;
    if (i > last) out.push(t.slice(last, i));
    const hover = ent.kind === 'card' ? hoverCardProps(ent.id) : ent.kind === 'space' ? hoverSpaceProps(ent.id) : ent.id ? hoverCharProps(ent.id) : {};
    out.push(<span class={`ent ent-${ent.kind}`} style={ent.seat !== undefined ? { '--seat': SEAT_COLORS[ent.seat] } as Record<string, string> : undefined} {...hover}>{w}</span>);
    last = i + w.length;
  }
  if (last < t.length) out.push(t.slice(last));
  return out;
}

export function LogPanel({ log, onCard, players = [] }: { log: LogEntry[]; onCard: (id: string) => void; players?: PlayerView[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [log.length]);
  const ents = useEntities(players);
  const shown = log.slice(-300);
  return (
    <div class="log" ref={ref}>
      {shown.map((e, i) => (
        <div key={log.length - shown.length + i} class={`le le-${e.kind ?? 'info'} ${e.to !== undefined ? 'le-private' : ''}`} style={e.kind === 'turn' ? SEAT_TEXT(e) : undefined}>
          {e.kind === 'turn' ? e.t : richLog(e.t, ents)}
          {e.card && e.kind === 'card' && !e.t.includes('【') && <a class="ent ent-card" {...hoverCardProps(e.card)} onClick={() => onCard(e.card!)}> 【{CARD[e.card]?.name}】</a>}
          {e.dice && <span class="le-dice">{e.dice.map((d) => DIE[d]).join('')}</span>}
        </div>
      ))}
    </div>
  );
}

export const DIE = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

/** 选项对应的版图格子（悬停时在版图上高亮） */
const optSpace = (v: string) => (SPACE[v] ? v : v === 'portal' ? 'm0' : null);
const CONTEXT_TAGS = new Set(['turnMenu', 'encounter', 'choice', 'yesno', 'reroll', 'buy', 'take']);

/** 当前要做的选择 */
export function DecisionPanel({ view, choose, names, onHoverOpt, hoverSpace }: {
  view: GameView;
  choose: (v: string) => void;
  names: string[];
  onHoverOpt?: (space: string | null) => void;
  hoverSpace?: string | null;
}) {
  const d = view.decision;
  const card = d?.card ?? view.focus;
  if (view.phase === 'over') return null;
  if (!d) {
    const who = view.waitingFor.map((s) => names[s]).join('、');
    return <div class="decision waiting"><div class="d-prompt"><span class="thinking" />等待 {who || '……'}</div></div>;
  }
  if (d.tag === 'pickChar') {
    return (
      <div class="decision">
        <div class="d-prompt">{d.prompt}</div>
        <div class="pick-chars">
          {d.options.map((o) => {
            const c = CHARACTER[o.v];
            return (
              <button class="pick-char" onClick={() => choose(o.v)}>
                <img src={charArt(o.v)} alt="" onError={hideOnError} />
                <div class="pc-info">
                  <b>{c.name}</b>
                  <small>{o.hint}</small>
                  <div class="pc-abil"><AlignBadge a={c.align} small />{c.abilities.map((a) => <EffectLine t={a} />)}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }
  const me = view.me !== null ? view.players[view.me] : null;
  const here = me && spaceAt(view as unknown as GameState, me.space);
  return (
    <div class="decision">
      <div class="d-prompt">{d.prompt}</div>
      {card && CARD[card] && <div class="d-card"><CardView id={card} size="md" /></div>}
      <div class="d-opts">
        {d.options.map((o, i) => {
          const sp = optSpace(o.v);
          return (
            <button
              class={`btn d-opt ${sp && sp === hoverSpace ? 'd-hot' : ''}`}
              onClick={() => choose(o.v)}
              onMouseEnter={() => onHoverOpt?.(sp)}
              onMouseLeave={() => onHoverOpt?.(null)}
              title={o.hint}
            >
              <span>{i < 9 && <kbd>{i + 1}</kbd>}{o.label}</span>
              {o.hint && <small>{o.hint}</small>}
            </button>
          );
        })}
      </div>
      {view.peek && (view.peek.adventure || view.peek.spell) && (
        <div class="peek">贤者之眼：冒险牌堆顶【{view.peek.adventure ? CARD[view.peek.adventure]?.name : '无'}】，法术牌堆顶【{view.peek.spell ? CARD[view.peek.spell]?.name : '无'}】</div>
      )}
      {here && CONTEXT_TAGS.has(d.tag) && !card && (
        <details class="d-here">
          <summary>你现在在：{here.name}（点开看这一格的规则）</summary>
          <p>{here.text}</p>
        </details>
      )}
    </div>
  );
}

/** 版图下沿的操作轮盘：中间是圆形的提示徽章，选项沿弧线一个接一个展开；点徽章收起 / 展开 */
export function DecisionWheel({ view, choose, onHoverOpt, hoverSpace, open, setOpen, onCard }: {
  view: GameView;
  choose: (v: string) => void;
  onHoverOpt?: (space: string | null) => void;
  hoverSpace?: string | null;
  open: boolean;
  setOpen: (v: boolean) => void;
  onCard: (id: string) => void;
}) {
  const d = view.decision!;
  const card = d.card ?? view.focus;
  const me = view.me !== null ? view.players[view.me] : null;
  const here = me && spaceAt(view as unknown as GameState, me.space);
  const n = d.options.length;
  // 里圈最多 5 个，其余放外圈（最多 7 个）；相邻两个选项至少隔开一个牌子的宽度
  const inner = n <= 5 ? n : Math.min(5, Math.ceil(n * 0.42));
  const R1 = 235, R2 = 360;
  const pos = d.options.map((_, i) => {
    const ring = i < inner ? 0 : 1;
    const m = ring ? n - inner : inner;
    const k = ring ? i - inner : i;
    const r = ring ? R2 : R1;
    const minStep = (2 * Math.asin(168 / (2 * r)) * 180) / Math.PI;
    const step = m > 1 ? Math.max(minStep, Math.min(48, 170 / (m - 1))) : 0;
    const a = ((270 + (k - (m - 1) / 2) * step) * Math.PI) / 180;
    return [Math.cos(a) * r, Math.sin(a) * r * 0.72] as const;
  });
  const height = (n > inner ? R2 : R1) * 0.72 + 150;
  return (
    <div class={`wheel ${open ? 'open' : 'closed'}`} style={{ height: `${height}px` }}>
      {open && d.options.map((o, i) => {
        const sp = optSpace(o.v);
        return (
          <button key={`${d.prompt}-${i}`} class={`w-opt ${sp && sp === hoverSpace ? 'hot' : ''}`} title={o.hint}
            style={{ '--x': `${pos[i][0]}px`, '--y': `${pos[i][1]}px`, animationDelay: `${i * 70}ms` } as Record<string, string>}
            onClick={() => choose(o.v)} onMouseEnter={() => onHoverOpt?.(sp)} onMouseLeave={() => onHoverOpt?.(null)}>
            {i < 9 && <kbd>{i + 1}</kbd>}
            <span class="w-label">{o.label}</span>
            {o.hint && <small>{o.hint}</small>}
          </button>
        );
      })}
      {card && CARD[card] && (
        <div class="w-card" onClick={() => onCard(card)} {...hoverCardProps(card)}>
          <CardView id={card} size="sm" />
        </div>
      )}
      <button class="w-hub" title={open ? '收起选项，看清版图' : '展开选项'} onClick={() => setOpen(!open)}>
        <span class="w-prompt">{d.prompt}</span>
        <small>{open ? '▾ 收起' : `▴ ${n} 个选项`}</small>
      </button>
      {here && CONTEXT_TAGS.has(d.tag) && !card && <div class="w-here" title={here.text}>📍 {here.name}<small>（鼠标停这里看规则）</small></div>}
    </div>
  );
}
