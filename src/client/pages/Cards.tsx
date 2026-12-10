import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { CARD as CARD_BY_ID, CARDS, CHARACTERS, PACKS } from '../../data';
import { CardView, CharacterCard, TYPE_ZH } from '../game/CardView';
import { go } from '../store';
import { GROUPS, SHORT } from './Options';
import { Icon, TYPE_ICON_NAME } from '../icons';
import { PACK_LOOK, PackEmblem } from '../pack-look';
import { REWARDS, sourceText } from '../../shared/rewards';
import { artId, charArtV, hasVariantArt, hideOnError } from '../art';
import { myEquip, myUnlocked } from '../cosmetics/store';
import { hasUi, uiArtIf } from '../ui-art';

const TABS = ['character', 'enemy', 'event', 'stranger', 'object', 'magic', 'follower', 'place', 'spell'] as const;
/** 图鉴里不单独列出的牌堆（购买牌、护符、任务、结局、阵营标记） */
const HIDDEN_DECKS = ['purchase', 'talisman', 'quest', 'ending', 'alignment', 'time', 'lycanthrope'];
const DECK_ZH: Record<string, string> = { dungeon: '地下城牌', treasure: '宝藏', city: '城市牌', highland: '高地牌', relic: '圣物', woodland: '林地牌', path: '路途', destiny: '天命', reward: '任务奖励', terrain: '地形牌', harbinger: '先驱者牌', omen: '预兆', varthrax: '瓦斯拉克斯牌', cadorus: '卡多鲁斯牌', grilipus: '格里利普斯牌', draconic: '龙主', nether: '冥界牌', bridge: '桥牌', tunnel: '隧道牌', remnant: '遗物', denizen: '居民', armoury: '军械库', pet: '宠物', emporium: '魔法商行', potion: '药水', stables: '马厩', wanted: '通缉令' };

const PACK_SECTIONS = [{ title: '基础', ids: ['base'] }, ...GROUPS.map((g) => ({ title: g.title, ids: g.ids }))];
/** 去掉扩展里重复收录的同名牌（_d / _h / _adv 这类后缀） */
const isDup = (id: string) => /_(r|d|f|t|c|h|w|s|b|x|v|g|n|e|u|k|adv)$/.test(id);
const shown = (pack: string, type: string) =>
  type === 'character' ? CHARACTERS.filter((c) => c.pack === pack).length
    : CARDS.filter((c) => c.pack === pack && !HIDDEN_DECKS.includes(c.deck) && c.type === type && !isDup(c.id)).length;

export function Cards() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('character');
  const [open, setOpen] = useState<string | null>(null);
  const [openChar, setOpenChar] = useState<string | null>(null);
  const [pack, setPack] = useState('base');
  // 卡牌大图：Esc 关掉（和对局里一样）
  useEffect(() => {
    if (!open && !openChar) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(null);
      setOpenChar(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, openChar]);
  const list = CARDS.filter((c) => c.pack === pack && !HIDDEN_DECKS.includes(c.deck) && c.type === tab && !isDup(c.id));
  const counts = Object.fromEntries(TABS.map((t) => [t, shown(pack, t)])) as Record<(typeof TABS)[number], number>;
  const packName = (id: string) => PACKS.find((p) => p.id === id)?.name ?? id;
  const total = (id: string) => TABS.reduce((n, t) => n + shown(id, t), 0);
  // 换扩展时：当前种类在新扩展里没有，就跳到第一个有牌的种类
  const pickPack = (id: string) => {
    setPack(id);
    if (!shown(id, tab)) setTab(TABS.find((t) => shown(id, t)) ?? 'character');
  };
  const empty = tab === 'character' ? !counts.character : !list.length;
  return (
    <div class="page">
      <header class="page-top">
        <button type="button" class="btn ghost" onClick={() => go('/')}>← 返回</button>
        <h1>卡牌图鉴</h1>
      </header>
      <nav class="cx-packs" aria-label="扩展">
        {PACK_SECTIONS.map((g) => (
          <div class="cx-sec" key={g.title}>
            <small class="cx-sec-t">{g.title}</small>
            <div class="cx-sec-row">
              {g.ids.filter((id) => PACKS.some((p) => p.id === id)).map((id) => {
                const col = (PACK_LOOK[id] ?? ['misc', '#c89a3a'])[1];
                return (
                  <button type="button" key={id} class={`cx-pack ${pack === id ? 'on' : ''}`} style={{ '--pk': col } as Record<string, string>}
                    aria-pressed={pack === id} title={SHORT[id] ?? packName(id)} onClick={() => pickPack(id)}>
                    <span class="cx-emb"><PackEmblem id={id} /></span>
                    <span class="cx-name">{packName(id)}</span>
                    <em class="cx-n">{total(id)}</em>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div class="cx-types" role="radiogroup" aria-label="种类">
        {TABS.map((t) => {
          const n = counts[t], label = t === 'character' ? '角色' : TYPE_ZH[t];
          return (
            <button type="button" key={t} role="radio" aria-checked={tab === t} class={`cx-type ${tab === t ? 'on' : ''}`} disabled={!n}
              title={n ? `${label} ${n} 张` : `${packName(pack)}没有${label}`} onClick={() => setTab(t)}>
              <Icon name={TYPE_ICON_NAME[t]} />
              <span>{label}</span>
              <em>{n}</em>
            </button>
          );
        })}
      </div>
      {empty && (
        <div class="cx-empty">
          <span class="cx-emb big" style={{ '--pk': (PACK_LOOK[pack] ?? ['misc', '#c89a3a'])[1] } as Record<string, string>}><Icon name={TYPE_ICON_NAME[tab]} /></span>
          <b>{packName(pack)}没有{tab === 'character' ? '角色' : TYPE_ZH[tab]}</b>
          <p>换个种类看看</p>
        </div>
      )}
      <div class="gallery">
        {tab === 'character'
          ? CHARACTERS.filter((c) => c.pack === pack).map((c) => <div key={c.id} class="g-item" onClick={() => setOpenChar(c.id)}><CharacterCard id={c.id} fixed /></div>)
          : list.map((c) => (
            <div key={c.id} onClick={() => setOpen(c.id)} class="g-item">
              <CardView id={c.id} size="md" fixed extra={[DECK_ZH[c.deck], c.copies > 1 ? `牌堆里有 ${c.copies} 张` : ''].filter(Boolean).join(' · ') || undefined} />
            </div>
          ))}
      </div>
      {open && <div class="modal" title="点空白处或按 Esc 关闭" onClick={() => setOpen(null)}><CardZoom id={open} /></div>}
      {openChar && <div class="modal" title="点空白处或按 Esc 关闭" onClick={() => setOpenChar(null)}><CharZoom id={openChar} /></div>}
    </div>
  );
}

/** 大图整体按屏幕缩放：手机横屏只有三四百像素高，整张卡（连同立绘条、立牌）缩到能完整看到为止，不放大 */
function useFit<T extends HTMLElement>(deps: unknown[]) {
  const ref = useRef<T>(null);
  const [z, setZ] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let cur = 1;
    const fit = () => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const w = r.width / cur, h = r.height / cur;
      const n = Math.min(1, (innerWidth * 0.96) / w, (innerHeight * 0.94) / h);
      if (Math.abs(n - cur) > 0.01) { cur = n; setZ(n); }
    };
    fit();
    // 卡面插画、立牌图片加载完高度会变
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    addEventListener('resize', fit);
    return () => { ro.disconnect(); removeEventListener('resize', fit); };
  }, deps);
  return [ref, z < 1 ? { zoom: z } : undefined] as const;
}

/** 角色大图：右边是版图上的立牌；左边一列立绘缩略图，原画 + 这个角色的替换立绘；解锁了的点一下就换着看，没解锁的蒙着锁（悬停看怎么解锁），✓ 是正在用的那套 */
function CharZoom({ id }: { id: string }) {
  const vars = REWARDS.filter((r) => r.kind === 'portrait' && r.char === id && hasVariantArt(id, r.variant));
  const using = myEquip.value.art[id] ?? '';
  const [cur, setCur] = useState<string>(vars.some((r) => r.variant === using) ? using : '');
  // 右边立着这套立绘对应的立牌（变体没画立牌时用原版）
  const std = uiArtIf('standees', cur && hasUi('standees', `${id}_${cur}`) ? `${id}_${cur}` : id);
  const opts = [{ v: '', name: '原画', open: true, hint: '原画' }, ...vars.map((r) => ({ v: r.variant!, name: r.name.split('·')[1] ?? r.name, open: myUnlocked.value.has(r.id), hint: sourceText(r.id) }))];
  const [fitRef, fitStyle] = useFit<HTMLDivElement>([id]);
  return (
    <div class="cx-zoom" ref={fitRef} style={fitStyle} onClick={(e) => e.stopPropagation()}>
      {vars.length > 0 && (
        <div class="cx-arts" role="radiogroup" aria-label="立绘">
          {opts.map((o) => (
            <button type="button" key={o.v} role="radio" aria-checked={cur === o.v} class={`cx-art ${cur === o.v ? 'on' : ''} ${o.open ? '' : 'locked'}`}
              title={o.open ? o.name : `${o.name} · ${o.hint}`} aria-disabled={!o.open} onClick={() => o.open && setCur(o.v)}>
              <img decoding="async" src={charArtV(id, o.v || undefined, true)} alt="" onError={hideOnError} />
              {!o.open && <i class="cx-art-lock" aria-hidden="true">🔒</i>}
              {o.v === using && <i class="cx-art-use" aria-label="正在用">✓</i>}
              <span>{o.name}</span>
            </button>
          ))}
        </div>
      )}
      <div class="modal-card"><CharacterCard id={id} art={charArtV(id, cur || undefined)} /></div>
      {std && (
        <figure class="cx-std" key={std} title="版图上的立牌">
          <img decoding="async" src={std} alt="" onError={hideOnError} />
          <i class="cx-std-base" aria-hidden="true" />
        </figure>
      )}
    </div>
  );
}

/** 牌的大图：敌人旁边站着它的立牌（战斗动画里出场的那个；没画好就只有卡） */
function CardZoom({ id }: { id: string }) {
  const std = CARD_BY_ID[id]?.type === 'enemy' ? uiArtIf('monsters', artId(id)) : null;
  const [fitRef, fitStyle] = useFit<HTMLDivElement>([id]);
  return (
    <div class="cx-zoom" ref={fitRef} style={fitStyle} onClick={(e) => e.stopPropagation()}>
      <div class="modal-card"><CardView id={id} size="lg" /></div>
      {std && (
        <figure class="cx-std" key={std} title="战斗里出场的立牌">
          <img decoding="async" src={std} alt="" onError={hideOnError} />
          <i class="cx-std-base" aria-hidden="true" />
        </figure>
      )}
    </div>
  );
}
