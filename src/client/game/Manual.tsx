import { useEffect, useRef, useState } from 'preact/hooks';
import { CARD, CHARACTER, CARDS, CHARACTERS, PACKS } from '../../data';
import { MANUAL, type ManualSection } from '../manual';
import { cardArt, charArt, hasCardArt, hasCharArt, hideOnError } from '../art';
import { Icon } from '../icons';
import { uiArtIf } from '../ui-art';
import { usePageTurn } from '../pageturn';
import { TYPE_ZH } from './CardView';
import '../book.css';
import { termify, useManualHandler } from '../ui/Terms';

/** 粗体 + 术语下划线（同一段里同一个术语只标第一次；指回本章 skip 的术语不标） */
const rich = (t: string, skip?: string, seen = new Set<string>()) => t.split(/\*\*(.+?)\*\*/g).map((x, i) => (i % 2 ? <b>{termify(x, seen, skip)}</b> : termify(x, seen, skip)));

/** 手册正文：每行一段，“- ”开头是列表项，**粗体**。bullet：书本里的版式，列表项前用这个图标 */
export function ManualBody({ s, bullet }: { s: ManualSection; bullet?: string }) {
  const out: preact.JSX.Element[] = [];
  let list: preact.JSX.Element[] = [];
  const flush = () => {
    if (list.length) out.push(<ul>{list}</ul>);
    list = [];
  };
  for (const line of s.body) {
    if (line.startsWith('- ')) list.push(<li>{bullet && <Icon name={bullet} class="li-ic" title="" />}{rich(line.slice(2), s.id)}</li>);
    else {
      flush();
      out.push(<p>{rich(line, s.id)}</p>);
    }
  }
  flush();
  return <>{out}</>;
}

/**
 * 章节引言：左边一枚金框徽记（本章图标），右边整句引言加金色引号。
 * 不做首字下沉：引言多是“变强 → 拿到护符 → …”这类流程短句，拆出第一个字会把词拆开
 */
function Incipit({ text, icon }: { text: string; icon: string }) {
  return (
    <div class="chap-brief">
      <span class="chap-seal" aria-hidden="true"><Icon name={icon} title="" /></span>
      <p class="chap-quote">{text}</p>
    </div>
  );
}

// ---------------- 每章的图标与插画 ----------------

interface ChapArt {
  /** 目录与列表项的图标 */
  icon: string;
  /** 插图：c: 卡牌、h: 角色 */
  plate?: `c:${string}` | `h:${string}`;
  /** 页底的相关卡牌小卡 */
  minis?: string[];
}

const CHAP: Record<string, ChapArt> = {
  goal: { icon: 'crown', plate: 'c:talisman', minis: ['sorcerer', 'solomons_crown', 'holy_grail'] },
  turn: { icon: 'turn', plate: 'h:minstrel', minis: ['guide', 'mule', 'raft'] },
  regions: { icon: 'gate', plate: 'c:magic_portal', minis: ['raft', 'giant', 'dragon'] },
  cards: { icon: 'event', plate: 'c:book_of_spells', minis: ['angel', 'wolf', 'hermit', 'sword', 'unicorn', 'shrine'] },
  combat: { icon: 'fight', plate: 'c:dragon', minis: ['ogre', 'ghost', 'sword', 'armour'] },
  stats: { icon: 'str', plate: 'h:dwarf', minis: ['potion_of_strength', 'mule', 'armour'] },
  spaces: { icon: 'place', plate: 'c:market', minis: ['healer', 'water_bottle', 'sorcerer'] },
  rulings: { icon: 'choice', plate: 'h:monk', minis: ['psionic_blast', 'counterspell', 'immobility', 'raft'] },
  keys: { icon: 'book', plate: 'c:orb_of_knowledge' },
  reaper: { icon: 'reaper', plate: 'h:knight', minis: ['the_boatman', 'cerberus', 'chimera'] },
  dungeon: { icon: 'key', plate: 'h:gladiator', minis: ['bronze_dragon', 'goblin_king', 'magic_mirror'] },
  frostmarch: { icon: 'quest', plate: 'h:warlock', minis: ['frost_giant', 'yeti', 'ice_sceptre'] },
  city: { icon: 'buy', plate: 'h:bounty_hunter', minis: ['clockwork_dragon', 'city_watch', 'festival'] },
  highland: { icon: 'mountain', plate: 'h:valkyrie', minis: ['roc', 'mountain_dragon', 'eagle_talon'] },
  woodland: { icon: 'tree', plate: 'h:leywalker', minis: ['queen_mab', 'greenman', 'wyrd_dragon'] },
  sacred_pool: { icon: 'pray', plate: 'h:chivalric_knight', minis: ['angel_of_mercy', 'warhorse', 'pit_fiend'] },
  blood_moon: { icon: 'werewolf', plate: 'h:vampire_hunter', minis: ['werewolf', 'direwolf', 'night_of_the_pumpkin_king'] },
  firelands: { icon: 'fire', plate: 'h:dervish', minis: ['ifrit_sultan', 'rise_of_the_phoenix', 'sandstorm'] },
  harbinger: { icon: 'harbinger', plate: 'h:celestial', minis: ['horseman_of_war', 'the_beast', 'seventh_sign'] },
  dragon: { icon: 'dragon', plate: 'h:dragon_rider', minis: ['lord_varthrax', 'lord_cadorus', 'lord_grilipus'] },
  cataclysm: { icon: 'denizen', plate: 'h:barbarian', minis: ['queen_of_ashes', 'ancient_lich', 'apocalypse_storm'] },
  nether_realm: { icon: 'evil', plate: 'c:nether_wyrm', minis: ['end_pandoras_box', 'end_the_gauntlet', 'titan_wraith'] },
  deep_realms: { icon: 'bridge', plate: 'c:void_minotaur', minis: ['plague_rat', 'skeleton_key', 'trapsmith'] },
  promo: { icon: 'reward', plate: 'c:doppelganger', minis: ['instructor', 'end_danse_macabre', 'end_crown_of_command'] },
};

interface Plate { src: string; kind: 'card' | 'char'; name: string; note: string }

const cardPlate = (id: string): Plate | null =>
  CARD[id] && hasCardArt(id) ? { src: cardArt(id), kind: 'card', name: CARD[id].name, note: TYPE_ZH[CARD[id].type] ?? '' } : null;
const charPlate = (id: string): Plate | null =>
  CHARACTER[id] && hasCharArt(id) ? { src: charArt(id), kind: 'char', name: CHARACTER[id].name, note: '角色' } : null;

/** 这一章的插图：指定的卡牌 / 角色；没有插画时退到该扩展的第一个有立绘的角色、第一张有插画的牌 */
function plateOf(s: ManualSection): Plate | null {
  const p = CHAP[s.id]?.plate;
  const want = p ? (p.startsWith('c:') ? cardPlate(p.slice(2)) : charPlate(p.slice(2))) : null;
  if (want) return want;
  const ch = CHARACTERS.find((c) => c.pack === s.pack && hasCharArt(c.id));
  if (ch) return charPlate(ch.id);
  const cd = CARDS.find((c) => c.pack === s.pack && hasCardArt(c.id));
  return cd ? cardPlate(cd.id) : null;
}

const minisOf = (s: ManualSection) => (CHAP[s.id]?.minis ?? []).filter((id) => CARD[id] && hasCardArt(id));
const iconOf = (s: ManualSection) => CHAP[s.id]?.icon ?? 'book';

/** 标题下的花饰分隔线 */
const Flourish = () => (
  <svg class="chap-orn" viewBox="0 0 240 22" aria-hidden="true">
    <path d="M4 11h78M158 11h78" stroke="currentColor" stroke-width=".8" />
    <path d="M30 11h52M158 11h52" stroke="currentColor" stroke-width="2.2" opacity=".55" />
    <path d="M82 11c8 0 10-7 18-7 6 0 8 4 5 6M158 11c-8 0-10-7-18-7-6 0-8 4-5 6M82 11c8 0 10 7 18 7 6 0 8-4 5-6M158 11c-8 0-10 7-18 7-6 0-8-4-5-6" fill="none" stroke="currentColor" stroke-width="1.1" />
    <path d="M120 3l7 8-7 8-7-8z" fill="currentColor" />
    <path d="M120 7l3.5 4-3.5 4-3.5-4z" fill="#fbf1d6" />
    <circle cx="108" cy="11" r="1.8" fill="currentColor" /><circle cx="132" cy="11" r="1.8" fill="currentColor" />
    <circle cx="4" cy="11" r="1.6" fill="currentColor" /><circle cx="236" cy="11" r="1.6" fill="currentColor" />
  </svg>
);

const NARROW = '(max-width: 899px)';

/**
 * 游戏手册：摊开的一本插画书，左页目录，右页正文，翻页有动画；窄屏单页，目录收进抽屉。
 * 对局中打开时传 packs：本局启用的扩展排在前面，其余收在“其他扩展”里；
 * 不传 packs（首页“规则手册”、#/rules）：基础规则加全部扩展，扩展归在“扩展规则”下，Esc 合上
 */
export function ManualModal({ packs, start, onClose }: { packs?: string[]; start?: string; onClose: () => void }) {
  const [cur, setCur] = useState(start ?? 'goal');
  const [all, setAll] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const base = MANUAL.filter((m) => m.pack === 'base');
  const standalone = !packs;
  const on = MANUAL.filter((m) => m.pack !== 'base' && (!packs || packs.includes(m.pack)));
  const off = MANUAL.filter((m) => m.pack !== 'base' && !!packs && !packs.includes(m.pack));
  const order = [...base, ...on, ...(all ? off : [])];
  const sec = MANUAL.find((m) => m.id === cur) ?? base[0];
  const idx = order.findIndex((m) => m.id === sec.id);
  const go = (id: string) => {
    if (id === sec.id) return;
    setCur(id);
    setDrawer(false);
  };
  // 点正文（或别处）的术语：翻到对应章节；本局没开的扩展章节先把“其他扩展”展开
  useManualHandler((id) => {
    if (!MANUAL.some((m) => m.id === id)) return;
    if (off.some((m) => m.id === id)) setAll(true);
    go(id);
  });
  // 翻页：一张书页以中缝为轴翻过去（pageturn.ts），窄屏时整页向左卷走
  const bookRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLElement>(null);
  const tocRef = useRef<HTMLElement>(null);
  usePageTurn(sec.id, order.map((m) => m.id), () => ({ host: bookRef.current, page: pageRef.current, opposite: tocRef.current }));
  const prev = idx > 0 ? order[idx - 1] : null;
  const next = idx >= 0 && idx < order.length - 1 ? order[idx + 1] : null;

  // ← → 翻页
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
      const to = e.key === 'ArrowLeft' ? prev : e.key === 'ArrowRight' ? next : null;
      if (!to) return;
      e.preventDefault();
      go(to.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // 不在对局里（对局有自己的 Esc 处理）：Esc 合上手册
  useEffect(() => {
    if (!standalone) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [standalone, onClose]);

  // 目录跟着翻页滚到当前章节
  useEffect(() => {
    document.querySelector('.tome .toc-item.on')?.scrollIntoView?.({ block: 'nearest' });
  }, [cur]);

  // 窄屏切回宽屏时收起抽屉
  useEffect(() => {
    const mq = window.matchMedia?.(NARROW);
    if (!mq) return;
    const f = () => !mq.matches && setDrawer(false);
    mq.addEventListener?.('change', f);
    return () => mq.removeEventListener?.('change', f);
  }, []);

  const no = (m: ManualSection) => order.findIndex((x) => x.id === m.id) + 1;
  const item = (m: ManualSection) => (
    <button type="button" class={`toc-item ${m.id === cur ? 'on' : ''}`} aria-current={m.id === cur ? 'page' : undefined} onClick={() => go(m.id)}>
      <span class="toc-ic" aria-hidden="true"><Icon name={iconOf(m)} /></span>
      <span class="toc-txt">
        <span class="toc-line"><span class="toc-title">{m.title}</span><span class="toc-dots" /><span class="toc-no">{no(m) || '·'}</span></span>
        <span class="toc-brief">{m.brief}</span>
      </span>
    </button>
  );
  const group = (t: string) => <div class="toc-g"><span>{t}</span></div>;
  const plate = plateOf(sec);
  const minis = minisOf(sec);
  // 正文很短的章节：插图不再绕排，和相关卡牌一起摆在页底，把版面撑满
  const short = sec.body.length <= 3 && sec.body.join('').length < 150;
  const plateFig = plate && (
    <figure class={`plate plate-${plate.kind}`}>
      <div class="plate-img"><img decoding="async" loading="lazy" src={plate.src} alt={plate.name} onError={hideOnError} /></div>
      <figcaption><b>{plate.name}</b>{plate.note && <span> · {plate.note}</span>}</figcaption>
    </figure>
  );
  const packName = sec.pack !== 'base' ? PACKS.find((p) => p.id === sec.pack)?.name : null;

  return (
    <div class="modal book-modal" onClick={onClose}>
      <div ref={bookRef} class={`book tome ${drawer ? 'drawer-open' : ''}`} role="dialog" aria-modal="true" aria-label="游戏手册" onClick={(e) => e.stopPropagation()}>
        <button type="button" class="book-ribbon" title="合上手册（Esc）" aria-label="合上手册" onClick={onClose}><span>✕</span></button>
        <nav ref={tocRef} class="bpage page-l" aria-label="目录">
          <div class="pg-frame" aria-hidden="true" />
          <header class="toc-head">
            <div class="book-h">游戏手册</div>
            <div class="book-sub"><i />目 录<i /></div>
          </header>
          <div class="toc">
            {group('基础规则')}
            {base.map(item)}
            {on.length > 0 && group(standalone ? '扩展规则' : '本局的扩展')}
            {on.map(item)}
            {off.length > 0 && (
              <button type="button" class="toc-more" onClick={() => setAll(!all)}>{all ? '▾ 收起其他扩展' : `▸ 其他扩展（${off.length}）`}</button>
            )}
            {all && off.map(item)}
          </div>
        </nav>
        <div class="toc-scrim" onClick={() => setDrawer(false)} />
        <div class="spine" aria-hidden="true" />
        <article ref={pageRef} class="bpage page-r" key={sec.id}>
          <div class="pg-frame" aria-hidden="true" />
          <div class="pg-scroll">
            <div class="pg-sheet">
              <header class="chap-head">
                <button type="button" class="toc-toggle" onClick={() => setDrawer(!drawer)} aria-expanded={drawer}><Icon name="book" /> 目录</button>
                <div class="chap-no"><span aria-hidden="true"><Icon name={iconOf(sec)} /></span> 第 {idx + 1 || '—'} 章 · {packName ? `扩展：${packName}` : '基础规则'}</div>
                <h2 class="chap-title">{sec.title}</h2>
                <Flourish />
              </header>
              {uiArtIf('vignettes', sec.id) && <figure class="chap-vig" aria-hidden="true"><img decoding="async" src={uiArtIf('vignettes', sec.id)!} alt="" onError={hideOnError} /></figure>}
              <Incipit text={sec.brief} icon={iconOf(sec)} />
              <div class="chap-main">
                {plate && !short && plateFig}
                <div class="chap-body"><ManualBody s={sec} bullet={iconOf(sec)} /></div>
              </div>
              {(minis.length > 0 || (short && plate)) && (
                <section class={`chap-minis ${short ? 'chap-gallery' : ''}`} aria-label={short ? '插图与相关的牌' : '本章相关的牌'}>
                  <div class="minis-h"><span>{short && plate ? '插图与相关的牌' : '本章相关的牌'}</span></div>
                  <div class="gallery-row">
                    {short && plate && plateFig}
                    {minis.length > 0 && (
                      <div class={`minis n${minis.length}`}>
                        {minis.map((id) => (
                          <figure class="mini">
                            <img decoding="async" src={cardArt(id, true)} alt="" loading="lazy" onError={hideOnError} />
                            <figcaption>{CARD[id].name}</figcaption>
                          </figure>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              )}
              <div class="chap-end" aria-hidden="true">❦</div>
            </div>
          </div>
          <footer class="page-foot">
            <button type="button" disabled={!prev} onClick={() => prev && go(prev.id)} title={prev ? `上一章：${prev.title}（←）` : undefined}>‹ 上一章</button>
            <span class="pg-no">{idx + 1 || '—'}</span>
            <button type="button" disabled={!next} onClick={() => next && go(next.id)} title={next ? `下一章：${next.title}（→）` : undefined}>下一章 ›</button>
          </footer>
        </article>
      </div>
    </div>
  );
}
