import { useEffect, useRef, useState } from 'preact/hooks';
import { CARD, CHARACTER, SPACE } from '../../data';
import type { Decision } from '../../engine/types';
import type { GameView } from '../../engine/view';
import { SEAT_COLORS, charArt, hasCharArt, hideOnError } from '../art';
import { prefs } from '../store';
import { AlignBadge, EffectLine } from './Glyphs';
import { hoverCard } from './Panels';
import { myCharArt } from '../cosmetics/store';

/** 角色牌的属性格 */
function Stat({ ic, k, v, cls }: { ic: string; k: string; v: number | string; cls: string }) {
  return <span class={`cpk-stat ${cls}`} title={k}><i>{ic}</i><b>{v}</b><small>{k}</small></span>;
}

/** 角色牌正面 */
function CharFace({ id }: { id: string }) {
  const c = CHARACTER[id];
  const items = (c.items ?? []).map((x) => CARD[x]?.name).filter(Boolean);
  return (
    <div class="cpk-face">
      <div class="cpk-art">
        <span class="cpk-art-ph">{c.name.slice(0, 1)}</span>
        {hasCharArt(id) && <img src={myCharArt(id)} alt="" onError={hideOnError} />}
        <div class="cpk-title">
          <b>{c.name}</b>
          <small>{c.en}</small>
        </div>
      </div>
      <div class="cpk-stats">
        <Stat ic="⚔" k="力量" v={c.str} cls="s-str" />
        <Stat ic="✦" k="技巧" v={c.craft} cls="s-craft" />
        <Stat ic="♥" k="生命" v={c.life} cls="s-life" />
        <Stat ic="★" k="命运" v={c.fate} cls="s-fate" />
      </div>
      <div class="cpk-meta">
        <AlignBadge a={c.align} small />
        <span class="cpk-start" title="开局站在这一格">📍 {SPACE[c.start]?.name ?? c.start}出发</span>
        <span class="cpk-gold" title="开局金币">● {c.gold ?? 1}</span>
        {c.spells > 0 && <span class="cpk-sp" title="开局抽的法术">✧ 法术 {c.spells}</span>}
        {items.length > 0 && <span class="cpk-sp" title="开局带的物品">⚒ {items.join('、')}</span>}
      </div>
      <div class="cpk-abil">{c.abilities.map((a) => <EffectLine t={a} />)}</div>
    </div>
  );
}

/**
 * 开局选角的翻牌仪式：几张角色牌背面朝上发出来，依次翻开，点一张就选它。
 * “随机”规则（只有一个选项）直接翻开那一张，点它或按钮出发。阵亡后换新角色也用这个。
 */
/** top：铺满屏幕时会盖住中间一栏顶上的状态条（在线对局的连接状态、倒计时），在这里再显示一份 */
export function CharPick({ view, d, choose, top }: { view: GameView; d: Decision; choose: (v: string) => void; top?: preact.ComponentChildren }) {
  const ids = d.options.map((o) => String(o.v)).filter((v) => CHARACTER[v]);
  const k = prefs.value.speed ?? 1;
  const [flipped, setFlipped] = useState(k ? 0 : ids.length);
  const [chosen, setChosen] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => {
    hoverCard.value = null;
    if (!k) return;
    // 发牌（每张 ~150ms）之后一张张翻开
    const t0 = 420 + ids.length * 150;
    ids.forEach((_, i) => timers.current.push(setTimeout(() => setFlipped((f) => Math.max(f, i + 1)), (t0 + i * 520) * Math.max(k, 0.4))));
    return () => timers.current.forEach(clearTimeout);
  }, []);
  const pick = (id: string, i: number) => {
    if (chosen) return;
    // 还没翻开的牌：先翻开它（不直接选）
    if (i >= flipped) return setFlipped(ids.length);
    setChosen(id);
    setTimeout(() => choose(id), k ? 650 * Math.max(k, 0.5) : 0);
  };
  const p = view.players[d.seat];
  const single = ids.length === 1;
  const others = view.phase === 'setup' ? view.players.filter((q) => q.seat !== d.seat) : [];
  return (
    <div class={`cpk n${ids.length} ${chosen ? 'done' : ''}`} style={{ '--seat': SEAT_COLORS[d.seat] } as Record<string, string>}>
      {top && <div class="cpk-top">{top}</div>}
      <div class="cpk-head">
        <small class="cpk-who"><i />{p?.name}{view.phase !== 'setup' ? ' · 换一个新角色继续冒险' : ''}</small>
        <h2>{single ? '命运为你选定了' : d.prompt}</h2>
        <p>{single ? '随机分配角色：翻开的就是你的角色' : '翻开的牌里挑一位：看力量、技巧、能力，还有他从哪里出发、属于哪个阵营'}</p>
        {/* 新手引导开着、第一次选角色时多一句建议（引导卡会被这个界面盖住，所以写在这里） */}
        {!single && view.phase === 'setup' && prefs.value.tutorial !== false && <p class="cpk-tip">💡 第一次玩，挑力量或技巧高一点、本领看得懂的就行</p>}
      </div>
      <div class="cpk-row">
        {ids.map((id, i) => (
          <button type="button" key={id} class={`cpk-card ${i < flipped ? 'up' : ''} ${chosen === id ? 'chosen' : chosen ? 'gone' : ''}`}
            style={{ '--i': i, '--n': ids.length } as Record<string, number>} onClick={() => pick(id, i)}
            title={i < flipped ? `选择${CHARACTER[id].name}` : '翻开这张'}>
            <div class="cpk-inner">
              <div class="cpk-back"><span>♛</span><small>圣符国度</small></div>
              <CharFace id={id} />
            </div>
            {i < 9 && i < flipped && <kbd>{i + 1}</kbd>}
          </button>
        ))}
      </div>
      <div class="cpk-foot">
        {single
          ? <button type="button" class="btn primary" disabled={!flipped || !!chosen} onClick={() => pick(ids[0], 0)}>以{CHARACTER[ids[0]]?.name}出发</button>
          : flipped < ids.length
            ? <button type="button" class="btn" onClick={() => setFlipped(ids.length)}>全部翻开</button>
            : <span class="muted">点一张牌选择（也可以按数字键）</span>}
        {others.length > 0 && (
          <div class="cpk-seats">
            {others.map((q) => {
              const busy = view.waitingFor.includes(q.seat);
              return <span class={`cpk-seat ${busy ? 'busy' : 'ok'}`} style={{ '--seat': SEAT_COLORS[q.seat] } as Record<string, string>}><i />{q.name}<small>{busy ? (q.ai ? '思考中……' : '选择中……') : '已选好'}</small></span>;
            })}
          </div>
        )}
      </div>
    </div>
  );
}
