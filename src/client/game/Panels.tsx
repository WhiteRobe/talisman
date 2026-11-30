import { useEffect, useRef } from 'preact/hooks';
import { CARD, CHARACTER, SPACE } from '../../data';
import type { GameView, PlayerView } from '../../engine/view';
import { ALIGN_ZH, type GameState, type LogEntry } from '../../engine/types';
import { spaceAt } from '../../engine/stats';
import { SEAT_COLORS, cardArt, charArt, hasCardArt, hideOnError } from '../art';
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
        <div class="pc-ava" title="查看角色能力" onClick={() => c && onChar?.(c.id)}>{c && <img src={charArt(c.id, true)} alt="" onError={hideOnError} />}{p.toad > 0 && <span class="pc-toad">🐸</span>}</div>
        <div class="pc-name">
          <b>{p.name}{view.me === p.seat && <span class="you">（你）</span>}</b>
          <span class="muted">{p.out ? '已出局' : c ? `${c.name} · ${ALIGN_ZH[p.align]}` : view.phase === 'setup' ? '正在选择角色' : '阵亡，等待新角色'}</span>
          {c && <span class="muted pc-where">📍{spaceAt(view as unknown as GameState, p.space)?.name}</span>}
        </div>
      </div>
      {c && (
        <>
          <div class="pc-stats">
            <span class="st-str" title={`印刷 ${c.str} + 标记 ${p.toad ? p.tStr : p.str}`}>力 {st.str}</span>
            <span class="st-craft" title={`印刷 ${c.craft} + 标记 ${p.toad ? p.tCraft : p.craft}`}>技 {st.craft}</span>
            <span class="st-life" title={`生命值 ${c.life}`}>命 {p.lives}<small>/{c.life}</small></span>
            <span class="st-fate" title={`命运值 ${c.fate}`}>{view.options.packs.includes('woodland') ? <>运 <span title="光明命运">☀{p.fate - Math.min(p.dark ?? 0, p.fate)}</span> <span title="黑暗命运">☾{Math.min(p.dark ?? 0, p.fate)}</span></> : <>运 {p.fate}</>}</span>
            <span class="st-gold">金 {p.gold}</span>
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
            {(p.rewards ?? []).map((r) => <span class="flag" title={CARD[r]?.text} onClick={() => onCard(r)}>奖励：{CARD[r]?.name}</span>)}
            {p.path && <span class="flag" title={CARD[p.path]?.text} onClick={() => onCard(p.path!)}>路途：{CARD[p.path]?.name}</span>}
            {(p.destinies ?? []).map((d) => <span class="flag" title={CARD[d]?.text} onClick={() => onCard(d)}>天命：{CARD[d]?.name}</span>)}
            {p.tokens && Object.entries(p.tokens).filter(([, n]) => n > 0).map(([k, n]) => <span class="flag">{TOKEN_ZH[k] ?? k} {n}</span>)}
            {p.next === 'wharf' && <span class="flag">码头坐船</span>}
            {!!view.ext[`bounty${p.seat}`] && <span class="flag">已领赏通缉令 {String(view.ext[`bounty${p.seat}`])}</span>}
            {p.char === 'elementalist' && !!view.ext[`elem${p.seat}`] && <span class="flag">元素之力：{view.ext[`elem${p.seat}`] === 'str' ? '力量' : '技巧'} +4</span>}
            {!!view.ext[`sage${p.seat}`] && <span class="flag" title={view.ext[`sage${p.seat}`] !== '?' ? CARD[view.ext[`sage${p.seat}`] as string]?.name : undefined}>暗置城市牌</span>}
            {Array.isArray(view.ext[`gifts${p.seat}`]) && (view.ext[`gifts${p.seat}`] as { id: string }[]).length > 0 && <span class="flag" title={(view.ext[`gifts${p.seat}`] as { id: string }[]).map((c) => CARD[c.id]?.name ?? '？').join('、')}>神赐 {(view.ext[`gifts${p.seat}`] as unknown[]).length}</span>}
            {view.ext.harbinger === p.space && <span class="flag bad">与先驱者同格</span>}
            {(trophyStr > 0 || trophyCraft > 0) && <span class="flag">战利品 力{trophyStr} 技{trophyCraft}</span>}
          </div>
          <div class="pc-items">
            {[...p.objects, ...p.followers].map((o) => (
              <button class={`chip ${CARD[o.id]?.type === 'follower' ? 'chip-f' : ''}`} title={CARD[o.id]?.name} onClick={() => onCard(o.id)}>
                {hasCardArt(o.id) && <img src={cardArt(o.id, true)} alt="" onError={hideOnError} />}
                <span>{CARD[o.id]?.name}</span>
              </button>
            ))}
            {p.spells.map((o) => (
              <button class="chip chip-s" onClick={() => onCard(o.id)}><span>✦ {CARD[o.id]?.name}</span></button>
            ))}
            {p.spellCount > p.spells.length && <span class="chip chip-s"><span>✦ 法术 ×{p.spellCount - p.spells.length}</span></span>}
          </div>
        </>
      )}
    </div>
  );
}

const SEAT_TEXT = (e: LogEntry) => (e.seat !== undefined ? { color: SEAT_COLORS[e.seat] } : undefined);

export function LogPanel({ log, onCard }: { log: LogEntry[]; onCard: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [log.length]);
  const shown = log.slice(-300);
  return (
    <div class="log" ref={ref}>
      {shown.map((e, i) => (
        <div key={log.length - shown.length + i} class={`le le-${e.kind ?? 'info'} ${e.to !== undefined ? 'le-private' : ''}`} style={e.kind === 'turn' ? SEAT_TEXT(e) : undefined}>
          {e.card && e.kind === 'card' ? <a onClick={() => onCard(e.card!)}>{e.t}</a> : e.t}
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
                  <ul>{c.abilities.map((a) => <li>{a}</li>)}</ul>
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
          <summary>所在格：{here.name}</summary>
          <p>{here.text}</p>
        </details>
      )}
    </div>
  );
}
