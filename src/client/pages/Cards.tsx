import { useEffect, useState } from 'preact/hooks';
import { CARDS, CHARACTERS, PACKS } from '../../data';
import { CardView, CharacterCard, TYPE_ZH } from '../game/CardView';
import { go } from '../store';
import { PACK_ORDER } from './Options';

const TABS = ['character', 'enemy', 'event', 'stranger', 'object', 'magic', 'follower', 'place', 'spell'] as const;
/** 图鉴里不单独列出的牌堆（购买牌、护符、任务、结局、阵营标记） */
const HIDDEN_DECKS = ['purchase', 'talisman', 'quest', 'ending', 'alignment', 'time', 'lycanthrope'];
const DECK_ZH: Record<string, string> = { dungeon: '地下城牌', treasure: '宝藏', city: '城市牌', highland: '高地牌', relic: '圣物', woodland: '林地牌', path: '路途', destiny: '天命', reward: '任务奖励', terrain: '地形牌', harbinger: '先驱者牌', omen: '预兆', varthrax: '瓦斯拉克斯牌', cadorus: '卡多鲁斯牌', grilipus: '格里利普斯牌', draconic: '龙主', nether: '冥界牌', bridge: '桥牌', tunnel: '隧道牌', remnant: '遗物', denizen: '居民', armoury: '军械库', pet: '宠物', emporium: '魔法商行', potion: '药水', stables: '马厩', wanted: '通缉令' };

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
  // 扩展的顺序和首页选扩展时一样
  const packs = [...PACKS].sort((a, b) => PACK_ORDER.indexOf(a.id) - PACK_ORDER.indexOf(b.id));
  const list = CARDS.filter((c) => c.pack === pack && !HIDDEN_DECKS.includes(c.deck) && c.type === tab && !/_(r|d|f|t|c|h|w|s|b|x|v|g|n|e|u|k|adv)$/.test(c.id));
  return (
    <div class="page">
      <header class="page-top">
        <button type="button" class="btn ghost" onClick={() => go('/')}>← 返回</button>
        <h1>卡牌图鉴</h1>
      </header>
      <div class="seg wrap">
        {packs.map((p) => <button type="button" class={pack === p.id ? 'on' : ''} onClick={() => setPack(p.id)}>{p.name}</button>)}
      </div>
      <div class="seg wrap">
        {TABS.map((t) => <button type="button" class={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t === 'character' ? '角色' : TYPE_ZH[t]}</button>)}
      </div>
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
