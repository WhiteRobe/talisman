import { signal } from '@preact/signals';
import { pushPin } from '../ui/pins';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CARD, CHARACTER, DRACONIC_LORDS, SPACE } from '../../data';
import type { GameView, PlayerView } from '../../engine/view';
import type { AiPeek } from './session';
import { type FightInfo, type FightSideInfo, type GameState, type LogEntry } from '../../engine/types';
import { fightTip, rollWhy, sideLines, tableHit } from './explain';
import { AlignBadge, EffectLine } from './Glyphs';
import { capacity, fateValue, lifeValue, objectLoad, spaceAt, spellLimit } from '../../engine/stats';
import type { Player } from '../../engine/types';
import { SEAT_COLORS, cardArt, charArt, hasCardArt, hideOnError, hasCharArt } from '../art';
import { figureArt } from '../ui-art';
import { questText } from '../../engine/encounter';
import { CardView } from './CardView';
import { ALIGN_ICON, DieFace, Icon, TAG_ICON_NAME, optIconName } from '../icons';
import { lookOf, myCharArt, seatCharArt } from '../cosmetics/store';
import { FrameDeco, TitleTag } from '../cosmetics/ui';
import type { OddsBrief, OddsInfo, Option } from '../../engine/types';
import { termify } from '../ui/Terms';
import { recommend, recommendOn } from './recommend';
import { landingOn, landingPreview, oddsText, pct } from './landing';

/** 只用视图数据估算力量 / 智力（不含战斗时的武器加成） */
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

/** 上限类数值：生命值、命运值、携带上限、法术上限（引擎函数在视图上算，出错就退回角色牌上的数） */
function limits(p: PlayerView, view: GameView) {
  const c = p.char ? CHARACTER[p.char] : null;
  const pl = p as unknown as Player;
  const safe = (f: () => number, d: number) => { try { const v = f(); return Number.isFinite(v) ? v : d; } catch { return d; } };
  return {
    life: safe(() => lifeValue(pl), c?.life ?? 0),
    fate: safe(() => fateValue(pl), c?.fate ?? 0),
    cap: safe(() => capacity(pl), 4),
    load: safe(() => objectLoad(pl), p.objects.length),
    spells: safe(() => spellLimit(view as unknown as GameState, pl), p.spellCount),
  };
}

/** 一排小格子：亮着的是当前值，暗的是到上限的空位，超出上限的标红（太多时改成一根连续的条） */
export function Pips({ n, max, kind, dark = 0 }: { n: number; max: number; kind: string; dark?: number }) {
  const total = Math.max(n, max);
  if (total <= 0) return <i class={`pips pk-${kind} empty`} />;
  if (total > 12) return <i class={`pips pk-${kind} bar ${n > max ? 'over' : ''}`}><i style={{ width: `${Math.min(100, (n / total) * 100)}%` }} /></i>;
  return (
    <i class={`pips pk-${kind} ${n > max ? 'over' : ''}`}>
      {Array.from({ length: total }, (_, i) => <i class={i >= n ? '' : i >= max ? 'x' : i >= n - dark ? 'on dk' : 'on'} />)}
    </i>
  );
}

/** 悬停预览卡牌：鼠标停在物品 / 法术 / 日志里的牌名上就浮出卡面（Board 里渲染 HoverCard） */
export const hoverCard = signal<{ id: string; x: number; y: number; char?: boolean; space?: boolean; figure?: boolean; tip?: string; list?: string[]; title?: string } | null>(null);
const ALIGN_TIP: Record<string, string> = {
  good: '😇 善良\n礼拜堂：免费补满生命或祈祷；墓地：失去 1 条生命。有些物品、随从、地点只对善良角色有用。',
  neutral: '☯ 中立\n礼拜堂花金币治疗，墓地花金币补命运。有些牌只对中立角色生效。',
  evil: '😈 邪恶\n墓地：免费补满命运或祈祷；礼拜堂：失去 1 条生命。有些物品、随从、地点只对邪恶角色有用。',
};

/** 属性：大字是角色卡上的初始值，右下角小字是全部加成合计（攒的、物品、随从、状态），+x / -x */
function Mod({ n }: { n: number }) {
  return n ? <sub class={`pm-mod ${n > 0 ? 'up' : 'down'}`}>{n > 0 ? `+${n}` : n}</sub> : null;
}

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

/** 正在行动的玩家：卡片左边一颗朝右的三棱柱水晶，绕指向的轴慢慢转 */
function TurnCrystal() {
  return <span class="turn-crystal" aria-hidden="true"><span class="tc-in"><i class="tc-f" /><i class="tc-b" /><i class="tc-l" /><i class="tc-t" /><i class="tc-d" /></span></span>;
}

export function PlayerCard({ p, view, onCard, onChar }: { p: PlayerView; view: GameView; onCard: (id: string) => void; onChar?: (id: string) => void }) {
  const c = p.char ? CHARACTER[p.char] : null;
  const st = stats(p, view);
  const active = view.active === p.seat;
  const trophyStr = p.trophies.reduce((a, t) => a + (CARD[t.id]?.str ?? 0), 0);
  const trophyCraft = p.trophies.reduce((a, t) => a + (CARD[t.id]?.craft ?? 0), 0);
  // 外观（成就奖励）：边框、称号、替换立绘
  const look = lookOf(p.seat);
  return (
    <div class={`pcard ${active ? 'pc-active' : ''} ${p.out ? 'pc-out' : ''} ${look.frame ? `pf-${look.frame}` : ''}`} data-seat={p.seat} data-fx-seat={p.seat} style={{ '--seat': SEAT_COLORS[p.seat] } as never}>
      <FrameDeco frame={look.frame} />
      {active && <TurnCrystal />}
      <div class="pc-top">
        <div class="pc-ava" {...(c ? hoverCharProps(c.id) : {})} onClick={() => c && onChar?.(c.id)}>{c && hasCharArt(c.id) ? <img decoding="async" src={seatCharArt(p.seat, c.id, true)} alt="" onError={hideOnError} /> : <span class="pc-ava-fb">{c ? c.name.slice(0, 1) : '？'}</span>}{p.toad > 0 && <span class="pc-toad"><Icon name="toad" /></span>}</div>
        <div class="pc-name">
          <b>{p.name}<TitleTag k={look.title} />{view.me === p.seat && <span class="you">（你）</span>}</b>
          <span class="muted">{p.out ? '已出局' : c ? <>{c.name} <AlignBadge a={p.align} small /></> : view.phase === 'setup' ? '正在选角色' : '阵亡，等待新角色'}</span>
          {c && <span class="muted pc-where"><Icon name="location" />{spaceAt(view as unknown as GameState, p.space)?.name}</span>}
        </div>
      </div>
      {c && (
        <>
          <div class="pc-stats2">
            <div class="stat s-str" data-stat="str" data-seat={p.seat} {...hoverTipProps(`str${p.seat}`, `⚔ 力量 ${st.str}（初始 ${c.str}${st.str - c.str ? `，加成 ${st.str - c.str > 0 ? '+' : ''}${st.str - c.str}` : ''}）\n角色本来 ${c.str}，后来攒了 ${p.toad ? p.tStr : p.str}，其余来自物品、随从的加成。\n普通战斗时掷骰加上力量。`)}><i><Icon name="str" /></i><b>{p.toad ? 1 : c.str}</b><Mod n={st.str - (p.toad ? 1 : c.str)} /><small>力量</small></div>
            <div class="stat s-craft" data-stat="craft" data-seat={p.seat} {...hoverTipProps(`craft${p.seat}`, `✦ 智力 ${st.craft}（初始 ${c.craft}${st.craft - c.craft ? `，加成 ${st.craft - c.craft > 0 ? '+' : ''}${st.craft - c.craft}` : ''}）\n角色本来 ${c.craft}，后来攒了 ${p.toad ? p.tCraft : p.craft}，其余来自物品、随从的加成。\n和灵体打（灵能战斗）时比智力；智力越高能带的法术越多。`)}><i><Icon name="craft" /></i><b>{p.toad ? 1 : c.craft}</b><Mod n={st.craft - (p.toad ? 1 : c.craft)} /><small>智力</small></div>
            <div class="stat s-fate" data-stat="fate" data-seat={p.seat} {...hoverTipProps(`fate${p.seat}`, `★ 命运 ${p.fate}\n花 1 点可以重掷一次自己的骰子。开局 ${c.fate} 点。${view.options.packs.includes('woodland') ? '\n林地扩展：☀ 光明命运和 ☾ 黑暗命运分开计，有的效果只能花其中一种。' : ''}`)}>
              <i><Icon name="fate" /></i>
              {view.options.packs.includes('woodland')
                ? <b><span title="光明命运"><Icon name="fate_light" />{p.fate - Math.min(p.dark ?? 0, p.fate)}</span><span title="黑暗命运"> <Icon name="fate_dark" />{Math.min(p.dark ?? 0, p.fate)}</span></b>
                : <b>{p.fate}</b>}
              <small>命运</small>
            </div>
            <div class="stat s-gold" data-stat="gold" data-seat={p.seat} {...hoverTipProps(`gold${p.seat}`, `● 金币 ${p.gold}\n在村庄、城市、商店里买东西、治伤用。`)}><i><Icon name="gold" /></i><b>{p.gold}</b><small>金币</small></div>
            <div class="stat s-life" data-stat="lives" data-seat={p.seat} {...hoverTipProps(`life${p.seat}`, `♥ 生命 ${p.lives} / ${c.life}\n掉到 0 就死。“治疗”最多补满到 ${c.life}，“获得生命”可以超过。`)}>
              <i><Icon name="life" /></i><b>{p.lives}<span class="of">/{c.life}</span></b>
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
            {p.char === 'elementalist' && !!view.ext[`elem${p.seat}`] && <span class="flag">元素之力：{view.ext[`elem${p.seat}`] === 'str' ? '力量' : '智力'} +4</span>}
            {!!view.ext[`sage${p.seat}`] && <span class="flag" title={view.ext[`sage${p.seat}`] !== '?' ? CARD[view.ext[`sage${p.seat}`] as string]?.name : undefined}>扣着一张城市牌</span>}
            {Array.isArray(view.ext[`gifts${p.seat}`]) && (view.ext[`gifts${p.seat}`] as { id: string }[]).length > 0 && <span class="flag" title={(view.ext[`gifts${p.seat}`] as { id: string }[]).map((c) => CARD[c.id]?.name ?? '？').join('、')}>神赐 {(view.ext[`gifts${p.seat}`] as unknown[]).length}</span>}
            {view.ext.harbinger === p.space && <span class="flag bad">和先驱者在同一格</span>}
            {(trophyStr > 0 || trophyCraft > 0) && <span class="flag">战利品 力{trophyStr} 智{trophyCraft}</span>}
          </div>
          {(() => {
            const lim = limits(p, view);
            return (
              <div class="pc-carry">
                <span data-stat="objects" data-seat={p.seat} {...hoverTipProps(`cap${p.seat}`, `🎒 携带物品 ${lim.load} / ${lim.cap}\n随从不占携带上限。超出上限时必须弃掉物品。`)}>🎒 物品 <Pips n={lim.load} max={lim.cap > 12 ? lim.load : lim.cap} kind="bag" /><b class={lim.load > lim.cap ? 'over' : ''}>{lim.load}/{lim.cap > 12 ? '∞' : lim.cap}</b></span>
                <span data-stat="spells" data-seat={p.seat} {...hoverTipProps(`spl${p.seat}`, `📜 法术 ${p.spellCount} / ${lim.spells}\n智力越高能带的法术越多。`)}>📜 法术 <Pips n={p.spellCount} max={lim.spells} kind="spell" /><b>{p.spellCount}/{lim.spells}</b></span>
              </div>
            );
          })()}
          <div class="pc-items">
            {[...p.objects, ...p.followers].map((o) => (
              <button class={`chip ${CARD[o.id]?.type === 'follower' ? 'chip-f' : ''}`} {...hoverCardProps(o.id)} onClick={() => onCard(o.id)}>
                {hasCardArt(o.id) && <img decoding="async" src={cardArt(o.id, true)} alt="" onError={hideOnError} />}
                <span>{CARD[o.id]?.name}</span>
              </button>
            ))}
            {p.spells.map((o) => (
              <button class="chip chip-s" {...hoverCardProps(o.id)} onClick={() => onCard(o.id)}><span><Icon name="spell" /> {CARD[o.id]?.name}</span></button>
            ))}
            {p.spellCount > p.spells.length && <span class="chip chip-s"><span><Icon name="spell" /> 法术 ×{p.spellCount - p.spells.length}</span></span>}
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
    (trophyStr > 0 || trophyCraft > 0) && `🏆 战利品：力量 ${trophyStr} / ${view.options.trophy}、智力 ${trophyCraft} / ${view.options.trophy}（够 ${view.options.trophy} 点换 1 点属性）`,
    view.ext.harbinger === p.space && '👁 和先驱者在同一格',
  ].filter(Boolean) as string[];
  const bad = p.toad > 0 || p.miss > 0 || p.enslaved || !!view.ext[`lycan${p.seat}`];
  const where = c ? spaceAt(view as unknown as GameState, p.space)?.name : '';
  const lim = limits(p, view);
  const woods = view.options.packs.includes('woodland');
  const dark = woods ? Math.min(p.dark ?? 0, p.fate) : 0;
  // 外观（成就奖励）：边框、称号、替换立绘
  const look = lookOf(p.seat);
  return (
    <div class={`pmini ${active ? 'pc-active' : ''} ${p.out ? 'pc-out' : ''} ${look.frame ? `pf-${look.frame}` : ''}`} data-seat={p.seat} data-fx-seat={p.seat} style={{ '--seat': SEAT_COLORS[p.seat] } as never}>
      <FrameDeco frame={look.frame} />
      {active && <TurnCrystal />}
      <div class="pm-ava" data-anchor="avatar" data-seat={p.seat} {...(c ? hoverCharProps(c.id) : {})} onClick={() => c && onChar?.(c.id)}>
        {c && hasCharArt(c.id) ? <img decoding="async" src={seatCharArt(p.seat, c.id, true)} alt="" onError={hideOnError} /> : <span class="pc-ava-fb">{c ? c.name.slice(0, 1) : '？'}</span>}
        {p.toad > 0 && <span class="pc-toad"><Icon name="toad" /></span>}
      </div>
      {/* 阵营：挂在头像左上角，悬停看是哪个阵营、影响什么 */}
      {c && <i class={`pm-al pm-al-badge al-${p.align}`} {...hoverTipProps(`al${p.seat}`, ALIGN_TIP[p.align as string] ?? '')}><Icon name={ALIGN_ICON[p.align as string] ?? 'neutral'} /></i>}
      {/* 状态（路途、战利品等）：挂在头像左下角，右边那排图标放不下 */}
      {c && flags.length > 0 && <span class={`pm-ic pm-flags ${bad ? 'bad' : ''}`} {...hoverTipProps(`fl${p.seat}`, `⚑ 状态\n${flags.join('\n')}`)}><Icon name="turn" /><b>{flags.length}</b></span>}
      <div class="pm-body">
        <div class="pm-name">
          <b>{p.name}</b>
          <TitleTag k={look.title} />
          {c && where && <span class="pm-at" title={`在 ${where}`}>{where}</span>}
        </div>
        {c ? (
          <>
            <div class="pm-stats">
              <span class="pm-s s-str" data-stat="str" data-seat={p.seat} {...hoverTipProps(`str${p.seat}`, `⚔ 力量 ${st.str}（初始 ${c.str}${st.str - c.str ? `，加成 ${st.str - c.str > 0 ? '+' : ''}${st.str - c.str}` : ''}）\n角色本来 ${c.str}，后来攒了 ${p.toad ? p.tStr : p.str}，其余来自物品、随从。\n普通战斗时掷骰加上力量。`)}>{p.toad ? 1 : c.str}<Mod n={st.str - (p.toad ? 1 : c.str)} /></span>
              <span class="pm-s s-craft" data-stat="craft" data-seat={p.seat} {...hoverTipProps(`craft${p.seat}`, `✦ 智力 ${st.craft}（初始 ${c.craft}${st.craft - c.craft ? `，加成 ${st.craft - c.craft > 0 ? '+' : ''}${st.craft - c.craft}` : ''}）\n角色本来 ${c.craft}，后来攒了 ${p.toad ? p.tCraft : p.craft}，其余来自物品、随从。\n灵能战斗比智力；智力越高能带的法术越多。`)}>{p.toad ? 1 : c.craft}<Mod n={st.craft - (p.toad ? 1 : c.craft)} /></span>
              <span class={`pm-s s-fate ${woods && dark ? 'has-dark' : ''}`} data-stat="fate" data-seat={p.seat} {...hoverTipProps(`fate${p.seat}`, `★ 命运 ${p.fate} / ${lim.fate}${woods ? `\n☀ 光明 ${p.fate - dark} · ☾ 黑暗 ${dark}` : ''}\n花 1 点可以重掷一次自己的骰子。`)}>
                {p.fate}<small>/{lim.fate}</small>
                <Pips n={p.fate} max={lim.fate} kind="fate" dark={dark} />
              </span>
              <span class="pm-s s-gold" data-stat="gold" data-seat={p.seat} {...hoverTipProps(`gold${p.seat}`, `● 金币 ${p.gold}\n买东西、治伤用。`)}>{p.gold}</span>
              <span class={`pm-s s-life ${p.lives <= 1 ? 'low' : ''}`} data-stat="lives" data-seat={p.seat} {...hoverTipProps(`life${p.seat}`, `♥ 生命 ${p.lives} / ${lim.life}\n掉到 0 就死。“治疗”最多补满到 ${lim.life}。`)}>
                {p.lives}<small>/{lim.life}</small>
                <Pips n={p.lives} max={lim.life} kind="life" />
              </span>
            </div>
            <div class="pm-icons">
              <span class={`pm-ic pm-bag ${bag.length ? '' : 'empty'} ${lim.load > lim.cap ? 'over' : ''}`} data-stat="objects" data-seat={p.seat} title={`携带物品 ${lim.load} / ${lim.cap > 12 ? '不限' : lim.cap}${p.followers.length ? `，随从 ${p.followers.length}` : ''}`} {...hoverListProps(`bag${p.seat}`, `🎒 ${p.name}的背包：物品 ${lim.load}/${lim.cap > 12 ? '不限' : lim.cap}${p.followers.length ? ` · 随从 ${p.followers.length}` : ''}`, bag)} onClick={(e) => { hoverCard.value = null; pushPin({ kind: 'card', h: { id: `bag${p.seat}`, x: e.clientX, y: e.clientY, list: bag, title: `🎒 ${p.name}的背包：物品 ${lim.load}/${lim.cap > 12 ? '不限' : lim.cap}${p.followers.length ? ` · 随从 ${p.followers.length}` : ''}` } }); }}>
                <Icon name="bag" />{lim.cap > 12 ? <b>{lim.load}</b> : <Pips n={lim.load} max={lim.cap} kind="bag" />}{p.followers.length > 0 && <b class="pm-fol">♞{p.followers.length}</b>}
              </span>
              <span class={`pm-ic ${p.spellCount ? '' : 'empty'}`} data-stat="spells" data-seat={p.seat} {...(p.spells.length ? hoverListProps(`sp${p.seat}`, `📜 ${p.name}的法术`, p.spells.map((x) => x.id)) : hoverTipProps(`sp${p.seat}`, `📜 法术 ${p.spellCount} 个\n${p.spellCount ? '别人的法术扣着放，看不到内容。' : '还没有法术。'}`))}><Icon name="spell" /><b>{p.spellCount}<small>/{lim.spells}</small></b></span>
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
  werewolf: { icon: '🐺', name: '狼人', text: '血月扩展。狼人在版图上游荡，被它咬到可能变成狼化者：晚上必须攻击同一格的人，还可能被村民认出来处死。' },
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
// 没加【】的牌名：只收 3 个字以上的敌人、怪客、随从，免得把普通词当成牌名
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
  // 实体（卡名、角色名、地名……）优先；实体之间的纯文字再标术语，整条日志里同一术语只标第一次
  const seen = new Set<string>();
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
    if (i > last) out.push(termify(t.slice(last, i), seen));
    const hover = ent.kind === 'card' ? hoverCardProps(ent.id) : ent.kind === 'space' ? hoverSpaceProps(ent.id) : ent.kind === 'figure' ? hoverFigureProps(ent.id) : ent.id ? hoverCharProps(ent.id) : {};
    // 玩家名字：保留座位色，有名字颜色（成就奖励）时只加一道同色系的下划线和光晕
    const nc = ent.kind === 'player' && ent.seat !== undefined ? lookOf(ent.seat).name : undefined;
    out.push(<span class={`ent ent-${ent.kind}${nc ? ` nc-log nc-l-${nc}` : ''}`} style={ent.seat !== undefined ? { '--seat': SEAT_COLORS[ent.seat] } as Record<string, string> : undefined} {...hover}>{w}</span>);
    last = i + w.length;
  }
  if (last < t.length) out.push(termify(t.slice(last), seen));
  return out;
}

/** 日志的一组：一个回合（开局前的条目单独一组） */
interface LogGroup { key: number; head?: LogEntry; items: { e: LogEntry; i: number }[] }
type LogFilter = 'all' | 'me' | 'fight';
/** 日志里每条掷骰命中的表格行（掷骰表） */
function rollHits(log: LogEntry[]): (string | null)[] {
  const hits: (string | null)[] = new Array(log.length).fill(null);
  const lastWhy: Record<number, string | null> = {};
  log.forEach((e, i) => {
    if (e.kind !== 'roll' || !e.dice || e.seat === undefined) return;
    const why = rollWhy(e.t) ?? (e.t.includes('重掷') ? lastWhy[e.seat] ?? null : null);
    lastWhy[e.seat] = why;
    if (!why) return;
    hits[i] = tableHit(why, e.dice);
    // 紧接着花命运重掷了：前一次的结果作废，只在最终那一条上显示
    if (e.t.includes('重掷')) for (let j = i - 1; j >= Math.max(0, i - 4); j--) if (log[j].kind === 'roll' && log[j].seat === e.seat) { hits[j] = null; break; }
  });
  return hits;
}

/** 一组收起时的摘要：战斗、阵亡、获得 */
function groupDigest(g: LogGroup): string {
  const fights = g.items.filter((x) => x.e.fight).length;
  const deaths = g.items.filter((x) => x.e.kind === 'warn' && x.e.t.includes('阵亡了')).length;
  const gains = g.items.filter((x) => x.e.kind === 'gain').length;
  return [fights && `⚔${fights}`, deaths && `☠${deaths}`, gains && `＋${gains}`, `${g.items.length} 条`].filter(Boolean).join(' · ');
}

export function LogPanel({ log, onCard, players = [], me = null }: { log: LogEntry[]; onCard: (id: string) => void; players?: PlayerView[]; me?: number | null }) {
  const ref = useRef<HTMLDivElement>(null);
  // 最新的在最上面：停在顶部时自动显示最新；用户往下翻看旧日志时不跳动，改为提示有几条新日志
  const stick = useRef(true);
  // 程序自己滚回顶部 / 补偿位置时触发的 scroll 事件不算“用户往下翻”（事件是异步的）
  const autoAt = useRef(0);
  const lastTop = useRef(0);
  const seenLen = useRef(log.length);
  // 离开顶部那一刻的回合数：翻看旧日志期间窗口的下沿（最早列出的回合）和“默认展开最近 3 个回合”都按它算，
  // 新回合只会加在上面，下面的回合不会被挤出窗口、也不会自动收起；回到顶部时解冻
  const frozen = useRef<number | null>(null);
  // 正在看的那一行（重绘前记下它离面板顶的距离，重绘后把它放回原处）：比按总高度差补偿准，
  // 上面插入、下面增删、上面的回合收起都不影响
  const anchor = useRef<{ sel: string; y: number } | null>(null);
  // 补偿时设下的 scrollTop：随后到来的 scroll 事件位置和它一样，就是补偿引起的
  const expectTop = useRef<number | null>(null);
  const [fresh, setFresh] = useState(0);
  const [filter, setFilter] = useState<LogFilter>('all');
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const [detail, setDetail] = useState<Record<number, boolean>>({});
  const [limit, setLimit] = useState(30);
  const ents = useEntities(players);
  const groups = useMemo(() => {
    const out: LogGroup[] = [{ key: -1, items: [] }];
    log.forEach((e, i) => {
      if (e.kind === 'turn' && /的回合/.test(e.t)) out.push({ key: i, head: e, items: [] });
      else out[out.length - 1].items.push({ e, i });
    });
    return out.filter((g) => g.head || g.items.length);
  }, [log.length, log[0]]);
  const hits = useMemo(() => rollHits(log), [log.length, log[0]]);
  // 复盘往回跳时日志会变短：冻结的位置不能超过现有回合数
  if (frozen.current !== null && frozen.current > groups.length) frozen.current = groups.length;
  // 重绘前：用户翻离了顶部，记下视口顶端那一行（data-a）和它离面板顶的距离。
  // 只在用户自己滚动之后重新记（或那一行不在了）：每次都重记的话，scrollTop 取整的零点几像素会一次次累积成缓慢漂移
  const el0 = ref.current;
  // （滚动事件要到下一帧才来：位置和上次知道的不一样，也说明用户刚滚过）
  if (el0 && !stick.current && !(anchor.current && Math.abs(el0.scrollTop - lastTop.current) < 1 && el0.querySelector(`[data-a="${anchor.current.sel}"]`))) {
    anchor.current = null;
    const top = el0.getBoundingClientRect().top;
    // 先按回合找到视口顶端所在的那一组，再在组里找那一行（日志很长时不用逐行量）
    const g = [...el0.querySelectorAll<HTMLElement>(':scope > .lg')].find((x) => x.getBoundingClientRect().bottom > top + 1);
    const row = g && [...g.querySelectorAll<HTMLElement>('[data-a]')].find((x) => x.getBoundingClientRect().bottom > top + 1);
    if (row) anchor.current = { sel: row.dataset.a!, y: row.getBoundingClientRect().top - top };
  }
  const toTop = () => {
    const el = ref.current;
    if (el) el.scrollTop = 0;
    autoAt.current = performance.now();
    lastTop.current = 0;
    stick.current = true;
    frozen.current = null;
    anchor.current = null;
    setFresh(0);
  };
  useLayoutEffect(() => {
    const added = log.length - seenLen.current;
    seenLen.current = log.length;
    const el = ref.current;
    if (stick.current) {
      if (el && el.scrollTop) toTop();
      return;
    }
    // 把正在看的那一行放回记下时的位置（浏览器自带的滚动锚定已关掉，免得补两次）
    const a = anchor.current;
    const row = a && el ? el.querySelector<HTMLElement>(`[data-a="${a.sel}"]`) : null;
    if (el && a && row) {
      const dy = row.getBoundingClientRect().top - el.getBoundingClientRect().top - a.y;
      if (dy) {
        el.scrollTop += dy;
        lastTop.current = el.scrollTop;
        expectTop.current = el.scrollTop;
      }
    }
    if (added > 0) setFresh((n) => n + added);
  });
  useEffect(toTop, [filter]);
  // 日志条目被重绘或面板关掉时收不到 mouseleave：离开时把悬停卡片一起收掉
  useEffect(() => () => { hoverCard.value = null; }, []);
  const onScroll = () => {
    const el = ref.current;
    if (!el) return;
    // 补偿位置引起的滚动事件（位置正是刚设的那个）：不算用户操作
    if (expectTop.current !== null && Math.abs(el.scrollTop - expectTop.current) < 1) return;
    expectTop.current = null;
    if (performance.now() - autoAt.current < 200) {
      if (stick.current) el.scrollTop = 0;
      lastTop.current = el.scrollTop;
      return;
    }
    // 用户自己滚了：下次重绘前重新记正在看的那一行
    anchor.current = null;
    // 只有真的往下翻了才算离开顶部：AI 连走很快时滚动事件可能晚到，不能据此判定
    const near = el.scrollTop <= 24;
    if (near) {
      if (!stick.current) {
        stick.current = true;
        // 回到顶部：解冻，窗口重新跟着最新的回合走
        if (frozen.current !== null) {
          frozen.current = null;
          setFresh(0);
        }
      }
    } else if (el.scrollTop > lastTop.current + 2 && stick.current) {
      stick.current = false;
      frozen.current = groups.length;
    }
    lastTop.current = el.scrollTop;
    if (stick.current && !near) el.scrollTop = 0;
    if (stick.current && fresh) setFresh(0);
  };
  const keep = (e: LogEntry) => filter === 'all' || (filter === 'me' ? e.seat === me || e.to === me : !!e.fight);
  // 窗口：最近 limit 个回合；翻看旧日志期间下沿冻结在离开顶部时的位置
  const base = frozen.current ?? groups.length;
  const shown = groups.slice(Math.max(0, base - limit));
  const latest = base - 3;
  const isOpen = (g: LogGroup, k: number) => filter !== 'all' || (open[g.key] ?? k >= latest);
  const entry = ({ e, i }: { e: LogEntry; i: number }) => (
    <div key={i} data-a={i} class={`le le-${e.kind ?? 'info'} ${e.to !== undefined ? 'le-private' : ''}`}>
      {e.kind === 'turn' ? e.t : richLog(e.t, ents)}
      {e.card && e.kind === 'card' && !e.t.includes('【') && <a class="ent ent-card" {...hoverCardProps(e.card)} onClick={() => onCard(e.card!)}> 【{CARD[e.card]?.name}】</a>}
      {e.dice && <span class="le-dice">{e.dice.map((d) => <DieFace n={d} />)}</span>}
      {hits[i] && <span class="le-hit" title="掷骰表里命中的这一条">→ {hits[i]}</span>}
      {e.src && CARD[e.src] && <a class="le-src" title="来源：点开看牌" {...hoverCardProps(e.src)} onClick={() => onCard(e.src!)}>← {CARD[e.src].name}</a>}
      {e.fight && <button class={`le-why ${detail[i] ? 'on' : ''}`} {...hoverTipProps(`fight${i}`, fightTip(e.fight))} onClick={() => setDetail({ ...detail, [i]: !detail[i] })}>为什么</button>}
      {e.fight && detail[i] && <FightDetail f={e.fight} onCard={onCard} />}
    </div>
  );
  return (
    <div class="logwrap">
      <div class="log-bar">
        {([['all', '全部'], ['me', '只看我'], ['fight', '只看战斗']] as [LogFilter, string][]).map(([k, label]) => (
          <button class={filter === k ? 'on' : ''} disabled={k === 'me' && me === null} title={k === 'me' && me === null ? '观战 / 回放时没有“我”' : undefined} onClick={() => setFilter(k)}>{label}</button>
        ))}
        <span class="lb-gap" />
        {/* 一个按钮来回切：还有收起的回合时“展开所有回合”，全部展开时“折叠旧回合” */}
        {shown.every((g, k0) => isOpen(g, groups.length - shown.length + k0))
          ? <button title="收起除最近 3 个回合外的全部回合" onClick={() => setOpen({})}>折叠旧回合</button>
          : <button title="展开当前列出的全部回合" onClick={() => setOpen(Object.fromEntries(shown.map((g) => [g.key, true])))}>展开所有回合</button>}
      </div>
      <div class="log newest-first" ref={ref} onScroll={onScroll}>
        {/* 回合分组倒序：最新回合在最上面，“开局”在最下面；组内仍按时间正序 */}
        {shown.map((g, k0) => [g, k0] as const).reverse().map(([g, k0]) => {
          const k = groups.length - shown.length + k0;
          const items = g.items.filter((x) => keep(x.e));
          if (filter !== 'all' && !items.length) return null;
          const o = isOpen(g, k);
          return (
            <div key={g.key} class={`lg ${o ? 'open' : 'shut'}`}>
              <div class="le le-turn lg-head" data-a={`g${g.key}`} style={g.head ? SEAT_TEXT(g.head) : undefined} onClick={() => setOpen({ ...open, [g.key]: !o })} title={o ? '点击收起这个回合' : '点击展开这个回合'}>
                <i class="lg-caret">{o ? '▾' : '▸'}</i>{g.head ? g.head.t.replace(/^—— | ——$/g, '') : '开局'}{!o && <small class="lg-digest">{groupDigest(g)}</small>}
              </div>
              {o && items.map(entry)}
            </div>
          );
        })}
        {groups.length > shown.length && <button class="log-more" onClick={() => setLimit(limit + 30)}>显示更早的 {Math.min(30, groups.length - shown.length)} 个回合</button>}
      </div>
      {fresh > 0 && <button class="log-fresh up" onClick={toTop}>↑ {fresh} 条新日志</button>}
    </div>
  );
}

/** 日志里展开的战斗明细：两边各自的攻击点数组成，来源牌可悬停 */
function FightDetail({ f, onCard }: { f: FightInfo; onCard: (id: string) => void }) {
  const side = (s: FightSideInfo) => {
    const lines = sideLines(s, f.psychic);
    return (
      <div class="fd-side">
        <b>{s.name}</b>
        <div class="fd-parts">
          {(s.parts ?? [{ src: f.psychic ? '智力' : '力量', n: s.base }]).map((x) => (
            <span class={`fd-part ${x.n < 0 ? 'neg' : ''} ${x.card ? 'link' : ''}`} {...(x.card ? hoverCardProps(x.card) : {})} onClick={() => x.card && onCard(x.card)}>{x.src}<i>{x.n > 0 ? '+' : '−'}{Math.abs(x.n)}</i></span>
          ))}
        </div>
        <small>{lines[lines.length - 1]}</small>
      </div>
    );
  };
  return <div class="fight-detail">{side(f.a)}<span class="fd-vs">对</span>{side(f.b)}</div>;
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
                <img src={myCharArt(o.v)} alt="" onError={hideOnError} />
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
  const rec = recommendOn() ? recommend(view, d) : null;
  return (
    <div class="decision">
      <div class="d-prompt">{termify(d.prompt)}</div>
      {d.odds && <OddsLine o={d.odds} />}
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
              <span>{i < 9 && <kbd>{i + 1}</kbd>}{o.label}{rec?.index === i && <i class="d-rec" title={rec.reason}>推荐</i>}</span>
              {o.hint && <small>{o.hint}</small>}
              {optOdds(d, o) && <small class="d-odds">{oddsText(optOdds(d, o)!)}</small>}
              {rec?.index === i && <small class="d-rec-why">💡 {rec.reason}</small>}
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

/** 按选项文字猜一个图标（行动托盘上用）：图标名见 ../icons */
const optIcon = (label: string, v: string, tag: string) => optIconName(label, !!SPACE[v] || v === 'portal', tag);

/** 决策类型的图标（提示牌上用） */
const TAG_ICON = TAG_ICON_NAME;

/** 版图底边的行动托盘：左边提示牌，右边一排行动牌，鼠标在选项之间移动不会经过版图 */
export function DecisionWheel({ view, choose, onHoverOpt, hoverSpace, open, setOpen, onCard, peek, who, color, extra, noRec }: {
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
  /** 托盘上方的附加说明条（响应类询问：谁的回合、发动效果、全部跳过……） */
  extra?: preact.ComponentChildren;
  /** 不挂推荐角标（教学关有自己的引导，别和剧本打架） */
  noRec?: boolean;
}) {
  const d = peek ? { prompt: peek.prompt, options: peek.options, card: peek.card, tag: 'choice' as const } : view.decision!;
  const card = d.card ?? (peek ? undefined : view.focus);
  // 正在和格子上的人物打交道（神秘人、铁匠、商人……）：托盘右边画出这个人
  const npcArt = figureArt('npc' in d ? d.npc : undefined, true);
  const me = view.me !== null ? view.players[view.me] : null;
  const here = !peek && me && spaceAt(view as unknown as GameState, me.space);
  const pick = peek?.pick ?? null;
  const shown = open || !!peek;
  // 只给自己面前的询问算：推荐角标、落点风险色点（AI 演示时不算）
  const mine = !peek && view.decision ? view.decision : null;
  const rec = mine && !noRec && recommendOn() ? recommend(view, mine) : null;
  const dots = mine && mine.tag === 'move' && landingOn() ? moveRisks(view, mine) : null;
  const press = useRef<{ t: ReturnType<typeof setTimeout>; fired: boolean } | null>(null);
  // 推荐理由：悬停或长按时浮出一句（和卡牌悬停同一个浮层）
  const whyKey = 'rec-why';
  const showWhy = (e: { clientX: number; clientY: number }, label: string) => { if (rec) hoverCard.value = { id: whyKey, x: e.clientX, y: e.clientY - 60, tip: `💡 推荐「${label}」\n${rec.reason}` }; };
  const hideWhy = () => { if (hoverCard.value?.id === whyKey) hoverCard.value = null; };
  useEffect(() => () => { if (hoverCard.value?.id === whyKey) hoverCard.value = null; }, []);
  return (
    <div class={`tray ${shown ? 'open' : 'closed'} ${peek ? 'ai' : ''}`} style={color ? { '--who': color } as Record<string, string> : undefined}>
      <div class="tray-plaque" onClick={() => !peek && setOpen(!open)} title={peek ? `${who ?? 'AI'} 正在选择` : open ? '收起托盘，看清版图' : '展开选项'}>
        <i class="tray-tag"><Icon name={peek ? 'ai' : TAG_ICON[d.tag] ?? 'choice'} /></i>
        <div class="tray-text">
          {who && <small class="tray-who">{who}{peek && <em class="tray-think" title={`${who} 正在选择`} aria-label={`${who} 正在选择`}><i /><i /><i /></em>}</small>}
          {/* 引擎的问句是对选择者说的（“你的回合”“你 6 对 10”）；看 AI 选择时把开头的“你”换成它的名字 */}
          <b>{peek && who ? d.prompt.replace(/^你的回合/, `${who} 的回合`).replace(/^你(?=[ ：:，])/, who) : termify(d.prompt)}</b>
          {mine?.odds && <OddsLine o={mine.odds} />}
          {here && CONTEXT_TAGS.has(d.tag) && !card && <small class="tray-here" title={here.text}><Icon name="location" /> {here.name}<span class="desk-only">（悬停看规则）</span></small>}
        </div>
        {!card && npcArt && <div class="tray-npc" aria-hidden="true"><img decoding="async" src={npcArt} alt="" onError={hideOnError} /></div>}
        {card && CARD[card] && <div class="tray-card" onClick={(e) => { e.stopPropagation(); onCard(card); }} {...hoverCardProps(card)}><CardView id={card} size="sm" /></div>}
      </div>
      {shown && (
        <div class={`tray-opts n${Math.min(d.options.length, 9)}`}>
          {d.options.map((o, i) => {
            const sp = optSpace(String(o.v));
            const hot = !!sp && sp === hoverSpace;
            return (
              <button key={`${d.prompt}-${i}`} data-v={String(o.v)} class={`tile ${hot ? 'hot' : ''} ${pick === i ? 'picked' : pick !== null ? 'faded' : ''} ${rec?.index === i ? 'rec' : ''}`}
                style={{ animationDelay: `${i * 60}ms` }} title={rec?.index === i ? `推荐：${rec.reason}` : o.hint ? `${o.label}：${o.hint}` : o.label}
                onClick={() => {
                  // 长按看了推荐理由：这一下不算选择
                  if (press.current?.fired) { press.current = null; return; }
                  if (!peek) choose(o.v);
                }}
                onMouseEnter={(e) => { onHoverOpt?.(sp); if (rec?.index === i) showWhy(e, o.label); }} onMouseLeave={() => { onHoverOpt?.(null); hideWhy(); }}
                onPointerDown={(e) => {
                  if (e.pointerType === 'mouse' || rec?.index !== i) return;
                  const at = { clientX: e.clientX, clientY: e.clientY };
                  const t = setTimeout(() => {
                    if (press.current) press.current.fired = true;
                    showWhy(at, o.label);
                    setTimeout(hideWhy, 3500);
                  }, 450);
                  press.current = { t, fired: false };
                }}
                onPointerUp={() => { if (press.current && !press.current.fired) { clearTimeout(press.current.t); press.current = null; } }}
                onPointerCancel={() => { if (press.current) clearTimeout(press.current.t); press.current = null; }}
                disabled={!!peek} tabIndex={peek ? -1 : undefined}>
                {i < 9 && !peek && <kbd>{i + 1}</kbd>}
                {'npc' in o && figureArt(o.npc, true)
                  ? <i class="tile-ic tile-npc"><img decoding="async" src={figureArt(o.npc, true)!} alt="" onError={hideOnError} /></i>
                  : <i class="tile-ic"><Icon name={optIcon(o.label, String(o.v), d.tag)} /></i>}
                <span class="tile-label">{o.label}</span>
                {o.hint && <small class="tile-hint">{o.hint}</small>}
                {mine && optOdds(mine, o) && <small class={`tile-odds ${oddsTone(optOdds(mine, o)!)}`}>{oddsShort(optOdds(mine, o)!)}</small>}
                {dots?.[i] && <i class={`tile-risk risk-${dots[i]!.risk}`} title={dots[i]!.summary} />}
                {rec?.index === i && <i class="tile-rec">推荐</i>}
              </button>
            );
          })}
        </div>
      )}
      {!peek && <button class="tray-fold" title={open ? '收起' : '展开'} onClick={() => setOpen(!open)}>{open ? '▾' : `▴ ${d.options.length}`}</button>}
      {extra}
    </div>
  );
}

/** 选项上要显示的胜率：选项自带的（开打、攻击、可选的打法），或重掷询问的“重掷 / 接受”两项 */
function optOdds(d: { odds?: OddsInfo; options: Option[] }, o: Option): OddsBrief | null {
  if (o.odds) return o.odds;
  if (d.odds?.kind === 'reroll' && o.v === 'yes') return d.odds;
  if (d.odds?.kind === 'reroll' && o.v === 'no' && d.odds.now) return d.odds.now;
  return null;
}
/** 角标上的短写：“胜 62%” */
const oddsShort = (o: OddsBrief) => `${o.approx ? '约' : ''}胜 ${pct(o.win)}${o.tie >= 0.005 ? ` · 平 ${pct(o.tie)}` : ''}`;
const oddsTone = (o: OddsBrief) => (o.win >= 0.65 ? 'good' : o.lose >= 0.5 ? 'bad' : 'mid');

/** 托盘说明里的胜率：战斗前“胜 / 平 / 负”，重掷时“重掷后胜率约 X%” */
export function OddsLine({ o }: { o: OddsInfo }) {
  const notes = o.notes?.length ? o.notes.join('；') : '';
  if (o.kind === 'reroll') {
    const now = o.now ? (o.now.win >= 1 ? '现在：赢' : o.now.lose >= 1 ? '现在：输' : o.now.tie >= 1 ? '现在：平手' : `现在：胜 ${pct(o.now.win)}`) : '';
    return <small class={`tray-odds ${oddsTone(o)}`} title={notes || undefined}>🎲 重掷后胜率{o.approx ? '约' : ''} {pct(o.win)}（平 {pct(o.tie)} · 负 {pct(o.lose)}）{now && <em>{now}</em>}</small>;
  }
  return (
    <small class={`tray-odds ${oddsTone(o)}`} title={notes || undefined}>
      {o.psychic ? '✦' : '⚔'} {o.mine !== undefined && <>你 {o.mine}+骰 对 {o.vs} {o.theirs}+骰：</>}{oddsText(o)}{o.death ? <em>（当场被杀死 {pct(o.death)}）</em> : null}
      {notes && <i class="odds-note">ⓘ</i>}
    </small>
  );
}

/** 移动询问每个选项的落点风险（托盘上的色点） */
function moveRisks(view: GameView, d: { seat: number; options: Option[] }) {
  return d.options.map((o) => {
    const sp = o.v === 'portal' ? 'm0' : SPACE[o.v] ? o.v : null;
    if (!sp) return null;
    return landingPreview(view, d.seat, sp, { bridge: !!o.hint?.includes('经哨兵桥过河'), portal: o.v === 'portal' });
  });
}
