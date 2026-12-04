import { useEffect, useState } from 'preact/hooks';
import { CARDS, CHARACTERS, PACKS } from '../../data';
import { CardView, CharacterCard, TYPE_ZH } from '../game/CardView';
import { go } from '../store';
import { GROUPS, SHORT } from './Options';
import { Icon, TYPE_ICON_NAME } from '../icons';

const TABS = ['character', 'enemy', 'event', 'stranger', 'object', 'magic', 'follower', 'place', 'spell'] as const;
/** 图鉴里不单独列出的牌堆（购买牌、护符、任务、结局、阵营标记） */
const HIDDEN_DECKS = ['purchase', 'talisman', 'quest', 'ending', 'alignment', 'time', 'lycanthrope'];
const DECK_ZH: Record<string, string> = { dungeon: '地下城牌', treasure: '宝藏', city: '城市牌', highland: '高地牌', relic: '圣物', woodland: '林地牌', path: '路途', destiny: '天命', reward: '任务奖励', terrain: '地形牌', harbinger: '先驱者牌', omen: '预兆', varthrax: '瓦斯拉克斯牌', cadorus: '卡多鲁斯牌', grilipus: '格里利普斯牌', draconic: '龙主', nether: '冥界牌', bridge: '桥牌', tunnel: '隧道牌', remnant: '遗物', denizen: '居民', armoury: '军械库', pet: '宠物', emporium: '魔法商行', potion: '药水', stables: '马厩', wanted: '通缉令' };

/** 扩展的徽记和主色（卡背同一套配色，一眼认出是哪个扩展） */
const PACK_LOOK: Record<string, [string, string]> = {
  base: ['talisman', '#c89a3a'], dungeon: ['key', '#a86a38'], city: ['castle', '#c0462e'], highland: ['mountain', '#7a98c0'], woodland: ['tree', '#6a9a3a'],
  dragon: ['dragon', '#c0302a'], cataclysm: ['fire', '#d06a20'], deep_realms: ['gate', '#7a80d0'], reaper: ['reaper', '#8a8a96'], frostmarch: ['scale', '#8ac8e8'],
  sacred_pool: ['heal', '#58b0c0'], blood_moon: ['werewolf', '#b0283a'], firelands: ['fire', '#e8762a'], harbinger: ['harbinger', '#a050c8'],
  nether_realm: ['hex', '#40b088'], promo: ['reward', '#e0b040'],
};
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
                const [ic, col] = PACK_LOOK[id] ?? ['misc', '#c89a3a'];
                return (
                  <button type="button" key={id} class={`cx-pack ${pack === id ? 'on' : ''}`} style={{ '--pk': col } as Record<string, string>}
                    aria-pressed={pack === id} title={SHORT[id] ?? packName(id)} onClick={() => pickPack(id)}>
                    <span class="cx-emb"><Icon name={ic} /></span>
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
              <CardView id={c.id} size="md" fixed extra={[DECK_ZH[c.deck], c.copies > 1 ? `共 ${c.copies} 张` : ''].filter(Boolean).join(' · ') || undefined} />
            </div>
          ))}
      </div>
      {open && <div class="modal" title="点空白处或按 Esc 关闭" onClick={() => setOpen(null)}><div class="modal-card"><CardView id={open} size="lg" /></div></div>}
      {openChar && <div class="modal" title="点空白处或按 Esc 关闭" onClick={() => setOpenChar(null)}><div class="modal-card"><CharacterCard id={openChar} /></div></div>}
    </div>
  );
}
