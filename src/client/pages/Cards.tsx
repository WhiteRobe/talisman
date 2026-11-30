import { useState } from 'preact/hooks';
import { CARDS, CHARACTERS, PACKS } from '../../data';
import { CardView, CharacterCard, TYPE_ZH } from '../game/CardView';
import { go } from '../store';

const TABS = ['character', 'enemy', 'event', 'stranger', 'object', 'magic', 'follower', 'place', 'spell'] as const;

export function Cards() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('character');
  const [open, setOpen] = useState<string | null>(null);
  const [pack, setPack] = useState('base');
  const list = CARDS.filter((c) => c.pack === pack && (c.deck === 'adventure' || c.deck === 'spell') && c.type === tab && !/_(r|d|f|t)$/.test(c.id));
  return (
    <div class="page">
      <header class="page-top">
        <button type="button" class="btn ghost" onClick={() => go('/')}>← 返回</button>
        <h1>卡牌图鉴</h1>
      </header>
      <div class="seg wrap">
        {PACKS.map((p) => <button type="button" class={pack === p.id ? 'on' : ''} onClick={() => setPack(p.id)}>{p.name}</button>)}
      </div>
      <div class="seg wrap">
        {TABS.map((t) => <button type="button" class={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t === 'character' ? '角色' : TYPE_ZH[t]}</button>)}
      </div>
      <div class="gallery">
        {tab === 'character'
          ? CHARACTERS.filter((c) => c.pack === pack).map((c) => <CharacterCard key={c.id} id={c.id} />)
          : list.map((c) => (
            <div key={c.id} onClick={() => setOpen(c.id)} class="g-item">
              <CardView id={c.id} size="md" extra={c.copies > 1 ? `共 ${c.copies} 张` : undefined} />
            </div>
          ))}
      </div>
      {open && <div class="modal" onClick={() => setOpen(null)}><div class="modal-card"><CardView id={open} size="lg" /></div></div>}
    </div>
  );
}
