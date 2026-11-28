import { useState } from 'preact/hooks';
import { CARDS, CHARACTERS } from '../../data';
import { CardView, CharacterCard, TYPE_ZH } from '../game/CardView';
import { go } from '../store';

const TABS = ['character', 'enemy', 'event', 'stranger', 'object', 'magic', 'follower', 'place', 'spell'] as const;

export function Cards() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('character');
  const [open, setOpen] = useState<string | null>(null);
  const list = CARDS.filter((c) => (c.deck === 'adventure' || c.deck === 'spell') && c.type === tab);
  return (
    <div class="page">
      <header class="page-top">
        <button type="button" class="btn ghost" onClick={() => go('/')}>← 返回</button>
        <h1>卡牌图鉴</h1>
      </header>
      <div class="seg wrap">
        {TABS.map((t) => <button type="button" class={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t === 'character' ? '角色' : TYPE_ZH[t]}</button>)}
      </div>
      <div class="gallery">
        {tab === 'character'
          ? CHARACTERS.map((c) => <CharacterCard key={c.id} id={c.id} />)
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
