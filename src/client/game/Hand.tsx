import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { CARD } from '../../data';
import type { CardInst, Option } from '../../engine/types';
import type { GameView, PlayerView } from '../../engine/view';
import { TYPE_ICON, cardArt, hasCardArt, hideOnError } from '../art';
import { hoverCard, hoverCardProps } from './Panels';

/** 小卡：插画 + 名字，悬停看大卡面（版图下的手牌、格子悬停卡里的冒险牌共用） */
export function MiniCard({ id, n, hot, tag, onClick, title, cls = '' }: {
  id: string;
  /** 右上角的小数字（剩余标记、轮数） */
  n?: number | string;
  /** 当前决策里可以直接用 */
  hot?: boolean;
  /** 底部的行动标签（“施放”“使用”） */
  tag?: string;
  onClick?: (e: MouseEvent) => void;
  title?: string;
  cls?: string;
}) {
  const d = CARD[id];
  if (!d) return null;
  const stat = d.str !== undefined ? d.str : d.craft !== undefined ? d.craft : undefined;
  return (
    <button type="button" class={`mc type-${d.type} ${hot ? 'hot' : ''} ${cls}`} data-card={id} title={title} {...hoverCardProps(id)} onClick={onClick}>
      <span class="mc-art">
        <i class="mc-ph">{TYPE_ICON[d.type] ?? '✦'}</i>
        {hasCardArt(id) && <img src={cardArt(id, true)} alt="" loading="lazy" onError={hideOnError} />}
      </span>
      {stat !== undefined && <i class={`mc-stat ${d.str !== undefined ? 'st-str' : 'st-craft'}`}>{stat}</i>}
      {n !== undefined && <i class="mc-n">{n}</i>}
      <span class="mc-name">{d.name}</span>
      {tag && <span class="mc-tag">{tag}</span>}
    </button>
  );
}

/** 选项的值里引用的牌 uid：“cast:12”“use:12”“genie:12:xx”或者就是“12”（后者要求选项文字里提到牌名） */
function optUid(v: string): { uid: number; strict: boolean } | null {
  const m = /^[a-z_]+(?::[a-z_]+)*:(\d+)(?::|$)/.exec(v);
  if (m) return { uid: Number(m[1]), strict: true };
  if (/^\d+$/.test(v)) return { uid: Number(v), strict: false };
  return null;
}

/** 选项的简短动词（小卡底部显示） */
function verb(o: Option, name: string): string {
  const v = String(o.v);
  if (v.startsWith('cast:')) return '施放';
  const m = /^([^【（(：:]{1,4})【/.exec(o.label);
  if (m) return m[1];
  if (o.label.includes(name)) return '选这张';
  return o.label.length <= 4 ? o.label : '可选';
}

/** 我手里每张牌在当前决策里对应的选项 */
export function cardOptions(p: PlayerView, opts: Option[]): Map<number, Option[]> {
  const out = new Map<number, Option[]>();
  const mine: CardInst[] = [...p.objects, ...p.followers, ...p.spells, ...p.trophies];
  const byUid = new Map(mine.map((c) => [c.uid, c]));
  const used = new Set<Option>();
  const add = (uid: number, o: Option) => {
    out.set(uid, [...(out.get(uid) ?? []), o]);
    used.add(o);
  };
  for (const o of opts) {
    const r = optUid(String(o.v));
    const c = r && byUid.get(r.uid);
    if (!c || !r) continue;
    if (r.strict || o.label.includes(CARD[c.id]?.name ?? '\u0000')) add(c.uid, o);
  }
  // 选项值里没有 uid、但文字里写着【牌名】：落到第一张同名牌上
  for (const o of opts) {
    if (used.has(o) || typeof o.v !== 'string') continue;
    const m = /【([^】]+)】/.exec(o.label);
    if (!m) continue;
    const c = mine.find((x) => CARD[x.id]?.name === m[1]);
    if (c) add(c.uid, o);
  }
  return out;
}

const MIN_KEY = 'tl.hand.min';

/** 版图左下角：我手里的物品 / 随从 / 法术 / 战利品，一排可直接点的小卡（在行动托盘上方，可收起） */
export function Hand({ view, pick, onCard }: { view: GameView; pick: (v: string) => void; onCard: (id: string) => void }) {
  const [min, setMin] = useState(() => localStorage.getItem(MIN_KEY) === '1');
  const [menu, setMenu] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const [bottom, setBottom] = useState(8);
  // 跟着行动托盘（和它上方的响应说明条）往上让：每次渲染后量一下，托盘尺寸变化时也量
  useLayoutEffect(() => {
    const el = ref.current;
    const wrap = el?.parentElement;
    if (!el || !wrap) return;
    const measure = () => {
      let top = wrap.clientHeight;
      for (const t of wrap.querySelectorAll<HTMLElement>(':scope > .tray, :scope > .dock')) {
        let y = t.offsetTop;
        for (const r of t.querySelectorAll<HTMLElement>('.resp-bar')) y = Math.min(y, t.offsetTop + r.offsetTop);
        top = Math.min(top, y);
      }
      const b = Math.max(8, wrap.clientHeight - top + 6);
      setBottom((old) => (Math.abs(old - b) > 1 ? b : old));
    };
    measure();
    // 观察回调里改状态会触发“ResizeObserver loop”警告：推到下一帧
    let raf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    });
    ro.observe(wrap);
    for (const t of wrap.querySelectorAll(':scope > .tray, :scope > .dock')) ro.observe(t);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  });
  const me = view.me !== null ? view.players[view.me] : null;
  if (!me || !me.char || me.out || view.phase === 'over') return null;
  const d = view.decision && view.decision.seat === me.seat ? view.decision : null;
  const opts = d ? cardOptions(me, d.options) : new Map<number, Option[]>();
  const groups: { key: string; title: string; list: CardInst[] }[] = [
    { key: 'obj', title: '物品', list: me.objects },
    { key: 'fol', title: '随从', list: me.followers },
    { key: 'sp', title: '法术', list: me.spells },
    { key: 'tro', title: '战利品', list: me.trophies },
  ];
  const extras = [
    ...(me.path ? [{ id: me.path, k: '路途' }] : []),
    ...(me.destinies ?? []).map((id) => ({ id, k: '天命' })),
    ...(me.rewards ?? []).map((id) => ({ id, k: '奖励' })),
  ].filter((x) => CARD[x.id]);
  const total = groups.reduce((a, g) => a + g.list.length, 0) + extras.length;
  const hotN = opts.size;
  const toggle = () => {
    localStorage.setItem(MIN_KEY, min ? '0' : '1');
    setMin(!min);
    setMenu(null);
  };
  const click = (c: CardInst) => (e: MouseEvent) => {
    e.stopPropagation();
    const o = opts.get(c.uid);
    if (!o?.length) return onCard(c.id);
    if (o.length === 1) {
      hoverCard.value = null;
      return pick(String(o[0].v));
    }
    setMenu(menu === c.uid ? null : c.uid);
  };
  // 一组牌多了就叠起来（扇形错开），悬停的那张抬起来
  const fan = total > 9;
  return (
    <div class={`hand ${min ? 'min' : ''} ${fan ? 'fan' : ''}`} ref={ref} style={{ bottom: `${bottom}px` }} onClick={() => setMenu(null)}>
      <button type="button" class={`hand-tab ${hotN ? 'has-hot' : ''} ${total ? '' : 'empty'}`} title={min ? '展开我的手牌' : '收起手牌，看清版图'} onClick={(e) => { e.stopPropagation(); toggle(); }}>
        <span>🎒 手牌</span><b>{total || '空'}</b>{hotN > 0 && <i class="hand-hot-n" title="当前可以直接用的牌">{hotN}</i>}{total > 0 && <em>{min ? '▴' : '▾'}</em>}
      </button>
      {!min && total > 0 && (
        <div class="hand-row">
          {groups.filter((g) => g.list.length).map((g) => (
            <div class={`hand-grp g-${g.key}`} key={g.key}>
              <small class="hand-grp-t">{g.title}</small>
              <div class="hand-cards">
                {g.list.map((c, i) => {
                  const o = opts.get(c.uid);
                  return (
                    <div class="hand-slot" key={c.uid} style={{ '--i': i } as Record<string, number>}>
                      <MiniCard id={c.id} hot={!!o} tag={o ? verb(o[0], CARD[c.id]?.name ?? '') : undefined} n={c.n !== undefined ? c.n : undefined}
                        title={o ? o.map((x) => x.label).join(' / ') : undefined} onClick={click(c)} />
                      {menu === c.uid && o && (
                        <div class="hand-menu" onClick={(e) => e.stopPropagation()}>
                          {o.map((x) => <button type="button" onClick={() => { setMenu(null); hoverCard.value = null; pick(String(x.v)); }}>{x.label}</button>)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          {extras.length > 0 && (
            <div class="hand-grp g-ext">
              <small class="hand-grp-t">林地 / 任务</small>
              <div class="hand-cards">{extras.map((x, i) => <div class="hand-slot" style={{ '--i': i } as Record<string, number>}><MiniCard id={x.id} tag={x.k} onClick={() => onCard(x.id)} /></div>)}</div>
            </div>
          )}
          {me.spellCount > me.spells.length && <span class="hand-empty">另有 {me.spellCount - me.spells.length} 个暗置法术</span>}
        </div>
      )}
    </div>
  );
}
