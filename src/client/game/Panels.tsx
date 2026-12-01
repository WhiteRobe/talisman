import { signal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { CARD, CHARACTER, DRACONIC_LORDS, SPACE } from '../../data';
import type { GameView, PlayerView } from '../../engine/view';
import type { AiPeek } from './session';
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
export const hoverCard = signal<{ id: string; x: number; y: number; char?: boolean; space?: boolean; figure?: boolean; tip?: string; list?: string[]; title?: string } | null>(null);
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

/** 悬停显示一段说明文字（属性格子等） */
export const hoverTipProps = (key: string, tip: string) => ({
  onMouseEnter: (e: MouseEvent) => { hoverCard.value = { id: key, x: e.clientX, y: e.clientY, tip }; },
  onMouseMove: (e: MouseEvent) => { if (hoverCard.value?.id === key) hoverCard.value = { id: key, x: e.clientX, y: e.clientY, tip }; },
  onMouseLeave: () => { if (hoverCard.value?.id === key) hoverCard.value = null; },
});

/** 悬停显示一组牌的缩略图（背包、法术） */
export const hoverListProps = (key: string, title: string, list: string[]) => ({
  onMouseEnter: (e: MouseEvent) => { hoverCard.value = { id: key, x: e.clientX, y: e.clientY, list, title }; },
  onMouseMove: (e: MouseEvent) => { if (hoverCard.value?.id === key) hoverCard.value = { id: key, x: e.clientX, y: e.clientY, list, title }; },
  onMouseLeave: () => { if (hoverCard.value?.id === key) hoverCard.value = null; },
});

/** 悬停预览版图棋子（狼人、死神、先驱者） */
export const hoverFigureProps = (id: string) => ({
  onMouseEnter: (e: MouseEvent) => { hoverCard.value = { id, x: e.clientX, y: e.clientY, figure: true }; },
  onMouseMove: (e: MouseEvent) => { if (hoverCard.value?.id === id) hoverCard.value = { id, x: e.clientX, y: e.clientY, figure: true }; },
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
            <div class="stat s-str" {...hoverTipProps(`str${p.seat}`, `⚔ 力量 ${st.str}\n角色本来 ${c.str}，后来攒了 ${p.toad ? p.tStr : p.str}，其余来自物品、随从的加成。\n普通战斗时掷骰加上力量。`)}><i>⚔</i><b>{st.str}</b><small>力量</small></div>
            <div class="stat s-craft" {...hoverTipProps(`craft${p.seat}`, `✦ 技巧 ${st.craft}\n角色本来 ${c.craft}，后来攒了 ${p.toad ? p.tCraft : p.craft}，其余来自物品、随从的加成。\n和灵体打（灵能战斗）时比技巧；技巧越高能带的法术越多。`)}><i>✦</i><b>{st.craft}</b><small>技巧</small></div>
            <div class="stat s-fate" {...hoverTipProps(`fate${p.seat}`, `★ 命运 ${p.fate}\n花 1 点可以重掷一次自己的骰子。开局 ${c.fate} 点。${view.options.packs.includes('woodland') ? '\n林地扩展：☀ 光明命运和 ☾ 黑暗命运分开计，有的效果只能花其中一种。' : ''}`)}>
              <i>★</i>
              {view.options.packs.includes('woodland')
                ? <b><span title="光明命运">☀{p.fate - Math.min(p.dark ?? 0, p.fate)}</span><span title="黑暗命运"> ☾{Math.min(p.dark ?? 0, p.fate)}</span></b>
                : <b>{p.fate}</b>}
              <small>命运</small>
            </div>
            <div class="stat s-gold" {...hoverTipProps(`gold${p.seat}`, `● 金币 ${p.gold}\n在村庄、城市、商店里买东西、治伤用。`)}><i>●</i><b>{p.gold}</b><small>金币</small></div>
            <div class="stat s-life" {...hoverTipProps(`life${p.seat}`, `♥ 生命 ${p.lives} / ${c.life}\n掉到 0 就死。“治疗”最多补满到 ${c.life}，“获得生命”可以超过。`)}>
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

/** 左栏的紧凑角色条：头像 + 五个彩色属性块 + 背包 / 法术 / 状态图标，细节都在悬停里 */
export function PlayerMini({ p, view, onCard, onChar }: { p: PlayerView; view: GameView; onCard: (id: string) => void; onChar?: (id: string) => void }) {
  const c = p.char ? CHARACTER[p.char] : null;
  const st = stats(p, view);
  const active = view.active === p.seat;
  const bag = [...p.objects, ...p.followers].map((o) => o.id);
  const trophyStr = p.trophies.reduce((a, t) => a + (CARD[t.id]?.str ?? 0), 0);
  const trophyCraft = p.trophies.reduce((a, t) => a + (CARD[t.id]?.craft ?? 0), 0);
  const flags = [
    p.toad > 0 && `🐸 变成蟾蜍（还剩 ${p.toad} 回合）`,
    p.miss > 0 && `⏸ 失去 ${p.miss} 回合`,
    p.enslaved && '⛓ 被奴役',
    p.quest && `📜 任务：${questText(p.quest.id)}`,
    !!view.ext[`lycan${p.seat}`] && '🐺 狼化者',
    p.space === 'c30' && '🔒 在监狱里',
    p.path && `🛤 路途：${CARD[p.path]?.name}`,
    ...(p.destinies ?? []).map((d) => `✧ 天命：${CARD[d]?.name}`),
    ...(p.rewards ?? []).map((r) => `🎁 奖励：${CARD[r]?.name}`),
    ...(p.tokens ? Object.entries(p.tokens).filter(([, n]) => n > 0).map(([k, n]) => `◆ ${TOKEN_ZH[k] ?? k} ×${n}`) : []),
    (trophyStr > 0 || trophyCraft > 0) && `🏆 战利品：力量 ${trophyStr}、技巧 ${trophyCraft}`,
    view.ext.harbinger === p.space && '👁 和先驱者在同一格',
  ].filter(Boolean) as string[];
  const bad = p.toad > 0 || p.miss > 0 || p.enslaved || !!view.ext[`lycan${p.seat}`];
  const where = c ? spaceAt(view as unknown as GameState, p.space)?.name : '';
  return (
    <div class={`pmini ${active ? 'pc-active' : ''} ${p.out ? 'pc-out' : ''}`} style={{ '--seat': SEAT_COLORS[p.seat] } as never}>
      <div class="pm-ava" {...(c ? hoverCharProps(c.id) : {})} onClick={() => c && onChar?.(c.id)}>
        {c && hasCharArt(c.id) ? <img src={charArt(c.id, true)} alt="" onError={hideOnError} /> : <span class="pc-ava-fb">{c ? c.name.slice(0, 1) : '？'}</span>}
        {p.toad > 0 && <span class="pc-toad">🐸</span>}
      </div>
      <div class="pm-body">
        <div class="pm-name">
          <b>{p.name}</b>
          {c && <i class={`pm-al al-${p.align}`} title={{ good: '善良', neutral: '中立', evil: '邪恶' }[p.align as string]}>{{ good: '✦', neutral: '⚖', evil: '☠' }[p.align as string]}</i>}
        </div>
        {c ? (
          <>
            <div class="pm-stats">
              <span class="pm-s s-str" {...hoverTipProps(`str${p.seat}`, `⚔ 力量 ${st.str}\n角色本来 ${c.str}，后来攒了 ${p.toad ? p.tStr : p.str}，其余来自物品、随从。\n普通战斗时掷骰加上力量。`)}>{st.str}</span>
              <span class="pm-s s-craft" {...hoverTipProps(`craft${p.seat}`, `✦ 技巧 ${st.craft}\n角色本来 ${c.craft}，后来攒了 ${p.toad ? p.tCraft : p.craft}，其余来自物品、随从。\n灵能战斗比技巧；技巧越高能带的法术越多。`)}>{st.craft}</span>
              <span class="pm-s s-fate" {...hoverTipProps(`fate${p.seat}`, `★ 命运 ${p.fate}${view.options.packs.includes('woodland') ? `（☀ ${p.fate - Math.min(p.dark ?? 0, p.fate)} · ☾ ${Math.min(p.dark ?? 0, p.fate)}）` : ''}\n花 1 点可以重掷一次自己的骰子。`)}>{p.fate}</span>
              <span class="pm-s s-gold" {...hoverTipProps(`gold${p.seat}`, `● 金币 ${p.gold}\n买东西、治伤用。`)}>{p.gold}</span>
              <span class={`pm-s s-life ${p.lives <= 1 ? 'low' : ''}`} {...hoverTipProps(`life${p.seat}`, `♥ 生命 ${p.lives} / ${c.life}\n掉到 0 就死。`)}>{p.lives}</span>
            </div>
            <div class="pm-icons">
              <span class={`pm-ic ${bag.length ? '' : 'empty'}`} {...hoverListProps(`bag${p.seat}`, `🎒 ${p.name}的背包（物品与随从）`, bag)} onClick={() => bag[0] && onCard(bag[0])}>🎒<b>{bag.length}</b></span>
              <span class={`pm-ic ${p.spellCount ? '' : 'empty'}`} {...(p.spells.length ? hoverListProps(`sp${p.seat}`, `📜 ${p.name}的法术`, p.spells.map((x) => x.id)) : hoverTipProps(`sp${p.seat}`, `📜 法术 ${p.spellCount} 个\n${p.spellCount ? '别人的法术是暗置的，看不到内容。' : '还没有法术。'}`))}>📜<b>{p.spellCount}</b></span>
              {flags.length > 0 && <span class={`pm-ic ${bad ? 'bad' : ''}`} {...hoverTipProps(`fl${p.seat}`, `⚑ 状态\n${flags.join('\n')}`)}>⚑<b>{flags.length}</b></span>}
              <span class="pm-where" title={where}>📍{where}</span>
            </div>
          </>
        ) : <div class="pm-where">{p.out ? '已出局' : view.phase === 'setup' ? '正在选角色' : '阵亡，等待新角色'}</div>}
      </div>
    </div>
  );
}

const SEAT_TEXT = (e: LogEntry) => (e.seat !== undefined ? { color: SEAT_COLORS[e.seat] } : undefined);

/** 日志里要标出来的名字：玩家、角色、地点、【牌名】。按长度从长到短匹配，免得“城市”吃掉“城市大门” */
type Ent = { kind: 'player' | 'char' | 'space' | 'card' | 'figure'; id: string; seat?: number };
/** 版图上的棋子（不是牌）：悬停显示说明 */
export const FIGURES: Record<string, { icon: string; name: string; text: string }> = {
  werewolf: { icon: '🐺', name: '狼人', text: '血月扩展。狼人在版图上游荡，被它咬到可能变成狼化者：夜里必须攻击同一格的人，还可能被村民认出来处死。' },
  reaper: { icon: '💀', name: '死神', text: '收割者扩展。谁移动时掷出 1，谁就要移动死神；死神停在谁那一格，谁就要掷骰查死神表，最坏会直接死掉。' },
  harbinger: { icon: '👁', name: '先驱者', text: '先驱者扩展。谁抽到事件牌，先驱者就移到谁那里。和它在同一区域时抽的牌换成先驱者牌；停在它那一格还要掷骰查表。' },
};
const CARD_BY_NAME = new Map<string, string>();
for (const [id, c] of Object.entries(CARD)) if (!CARD_BY_NAME.has(c.name)) CARD_BY_NAME.set(c.name, id);
const BASE_ENTS = new Map<string, Ent>();
for (const [id, c] of Object.entries(CHARACTER)) if (c.name.length > 1) BASE_ENTS.set(c.name, { kind: 'char', id });
for (const [id, sp] of Object.entries(SPACE)) if (sp.name.length > 1 && !BASE_ENTS.has(sp.name)) BASE_ENTS.set(sp.name, { kind: 'space', id });
for (const [id, f] of Object.entries(FIGURES)) BASE_ENTS.set(f.name, { kind: 'figure', id });
for (const l of DRACONIC_LORDS) BASE_ENTS.set(l.name, { kind: 'card', id: l.card });
// 没加【】的牌名：只收 3 个字以上的敌人、陌生人、随从，免得把普通词当成牌名
for (const [id, c] of Object.entries(CARD)) {
  if (c.name.length >= 3 && ['enemy', 'stranger', 'follower'].includes(c.type) && !BASE_ENTS.has(c.name) && !/_[a-z]$/.test(id)) BASE_ENTS.set(c.name, { kind: 'card', id });
}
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
    const hover = ent.kind === 'card' ? hoverCardProps(ent.id) : ent.kind === 'space' ? hoverSpaceProps(ent.id) : ent.kind === 'figure' ? hoverFigureProps(ent.id) : ent.id ? hoverCharProps(ent.id) : {};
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

/** 版图下沿的雷达轮盘：中间是提示徽章，选项是一圈一圈的扇环，由里向外逐圈展开；点徽章收起 / 展开 */
export function DecisionWheel({ view, choose, onHoverOpt, hoverSpace, open, setOpen, onCard, peek, who, color }: {
  view: GameView;
  /** 演示 AI 的选择：只读，亮出它选的那一项 */
  peek?: AiPeek | null;
  who?: string;
  color?: string;
  choose: (v: string) => void;
  onHoverOpt?: (space: string | null) => void;
  hoverSpace?: string | null;
  open: boolean;
  setOpen: (v: boolean) => void;
  onCard: (id: string) => void;
}) {
  const d = peek ? { prompt: peek.prompt, options: peek.options, card: peek.card, tag: 'choice' as const } : view.decision!;
  const card = d.card ?? (peek ? undefined : view.focus);
  const me = view.me !== null ? view.players[view.me] : null;
  const here = !peek && me && spaceAt(view as unknown as GameState, me.space);
  const pick = peek?.pick ?? null;
  const n = d.options.length;
  // 扇环按文字长短分配角度：每圈只占用需要的弧度，居中朝上；放不下就换到外一圈
  const HUB = 58, BAND = 50, GAP = 4, PAD = 1.2;
  const need = (o: { label: string }) => Math.min(190, Math.max(84, [...o.label].length * 14 + 38));
  const ringR = (k: number) => [HUB + GAP + k * (BAND + GAP), HUB + GAP + k * (BAND + GAP) + BAND] as const;
  const layout: { i: number; k: number; deg: number }[][] = [];
  {
    let k = 0, used = 0;
    d.options.forEach((o, i) => {
      const [ri, ro] = ringR(k);
      let deg = (need(o) / ((ri + ro) / 2)) * (180 / Math.PI) + PAD * 2;
      if (used + deg > 178 && layout[k]?.length) {
        k++;
        used = 0;
        const [ri2, ro2] = ringR(k);
        deg = (need(o) / ((ri2 + ro2) / 2)) * (180 / Math.PI) + PAD * 2;
      }
      (layout[k] ??= []).push({ i, k, deg: Math.min(deg, 178) });
      used += deg;
    });
  }
  const rings = layout.map((_, k) => ringR(k));
  const R = rings[rings.length - 1][1] + 12;
  const W = R * 2, H = R + HUB * 0.85;
  const cx = R, cy = R;
  const pt = (r: number, deg: number) => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)] as const;
  const sector = (ri: number, ro: number, a0: number, a1: number) => {
    const [x0, y0] = pt(ro, a0), [x1, y1] = pt(ro, a1), [x2, y2] = pt(ri, a1), [x3, y3] = pt(ri, a0);
    const big = a1 - a0 > 180 ? 1 : 0;
    return `M${x0},${y0} A${ro},${ro} 0 ${big} 1 ${x1},${y1} L${x2},${y2} A${ri},${ri} 0 ${big} 0 ${x3},${y3} Z`;
  };
  // 每圈的起止角（以正上方 270° 为中心）
  const spans = layout.map((ring) => {
    const tot = ring.reduce((x, g) => x + g.deg, 0);
    return [270 - tot / 2, 270 + tot / 2] as const;
  });
  const segs = layout.flatMap((ring, k) => {
    const [ri, ro] = rings[k];
    let a = spans[k][0];
    return ring.map((g, j) => {
      const a0 = a + PAD, a1 = a + g.deg - PAD;
      a += g.deg;
      const mid = (a0 + a1) / 2, rm = (ri + ro) / 2;
      const [tx, ty] = pt(rm, mid);
      const chord = 2 * rm * Math.sin(((a1 - a0) * Math.PI) / 360);
      return { i: g.i, k, j, a0, a1, ri, ro, tx, ty, chord };
    });
  });
  const outer = spans[spans.length - 1];
  return (
    <div class={`radar ${open || peek ? 'open' : 'closed'} ${peek ? 'ai' : ''}`} style={{ width: `${W}px`, height: `${H}px`, ...(color ? { '--who': color } : {}) } as Record<string, string>}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H}>
        <defs>
          <linearGradient id="rd-sweep" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffd84a" stop-opacity="0" /><stop offset="1" stop-color="#ffd84a" stop-opacity="0.45" /></linearGradient>
          <radialGradient id="rd-seg" cx={cx} cy={cy} r={R} gradientUnits="userSpaceOnUse"><stop offset="0.25" stop-color="#5a3a1a" /><stop offset="1" stop-color="#24160a" /></radialGradient>
          <radialGradient id="rd-seg-hot" cx={cx} cy={cy} r={R} gradientUnits="userSpaceOnUse"><stop offset="0.25" stop-color="#9a6a24" /><stop offset="1" stop-color="#4a2c10" /></radialGradient>
        </defs>
        {(open || peek) && <g class="rd-deco">
          {rings.map(([, ro], k) => { const [x0, y0] = pt(ro + GAP / 2, spans[k][0] - 3); const [x1, y1] = pt(ro + GAP / 2, spans[k][1] + 3); return <path key={k} d={`M${x0},${y0} A${ro + GAP / 2},${ro + GAP / 2} 0 0 1 ${x1},${y1}`} class="rd-ring" />; })}
          {Array.from({ length: Math.floor((outer[1] - outer[0] + 6) / 6) + 1 }, (_, t) => { const a = outer[0] - 3 + t * 6; const [x0, y0] = pt(R - 9, a); const [x1, y1] = pt(R - (t % 3 ? 5 : 1), a); return <line x1={x0} y1={y0} x2={x1} y2={y1} class="rd-tick" />; })}
          <g class="rd-sweep" style={{ transformOrigin: `${cx}px ${cy}px`, '--a0': `${outer[0] - 270}deg`, '--a1': `${outer[1] - 270}deg` } as Record<string, string>}><path d={sector(HUB, R - 6, 252, 270)} fill="url(#rd-sweep)" /></g>
        </g>}
        {(open || peek) && segs.map((g) => {
          const o = d.options[g.i];
          const sp = optSpace(o.v);
          const hot = !!sp && sp === hoverSpace;
          return (
            <g key={`${d.prompt}-${g.i}`} class={`rd-seg ${hot ? 'hot' : ''} ${peek ? 'ro' : ''} ${pick === g.i ? 'picked' : pick !== null ? 'faded' : ''}`} style={{ animationDelay: `${g.k * 180 + g.j * 70}ms`, transformOrigin: `${cx}px ${cy}px` }}
              onClick={() => !peek && choose(o.v)} onMouseEnter={() => onHoverOpt?.(sp)} onMouseLeave={() => onHoverOpt?.(null)}>
              <title>{o.hint ? `${o.label}：${o.hint}` : o.label}</title>
              <path d={sector(g.ri, g.ro, g.a0, g.a1)} class="rd-path" />
              <foreignObject x={g.tx - g.chord / 2} y={g.ty - 22} width={g.chord} height="44">
                <div class="rd-label">{g.i < 9 && <kbd>{g.i + 1}</kbd>}<b>{o.label}</b></div>
              </foreignObject>
            </g>
          );
        })}
      </svg>
      <button class="rd-hub" style={{ width: `${HUB * 2 - 8}px`, height: `${HUB * 2 - 8}px`, left: `${cx}px`, top: `${cy}px` }} title={peek ? `${who ?? 'AI'} 正在选择` : open ? '收起选项，看清版图' : '展开选项'} onClick={() => !peek && setOpen(!open)}>
        {who && <span class="rd-who">{who}</span>}
        <span class="w-prompt">{d.prompt}</span>
        {!open && !peek && <i class="rd-count">▴ {n}</i>}
      </button>
      {card && CARD[card] && (
        <div class="w-card" onClick={() => onCard(card)} {...hoverCardProps(card)}>
          <CardView id={card} size="sm" />
        </div>
      )}
      {here && CONTEXT_TAGS.has(d.tag) && !card && <div class="w-here" title={here.text}>📍 {here.name}<small>（鼠标停这里看规则）</small></div>}
    </div>
  );
}
