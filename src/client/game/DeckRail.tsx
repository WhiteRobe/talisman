// 牌堆架（右栏“局势”页）：主要牌堆的卡背 + 按剩余张数叠出的厚度 + 张数。
// 每个牌堆元素带稳定的 data-deck（取值见 pieces.ts 的 PILE_KEYS），给“卡牌从牌堆飞出”动画当起点：deckAnchor('adventure') 取元素。
import type { GameView } from '../../engine/view';
import { piles, type Pile } from './pieces';
import { CardBack, backDef } from './CardBack';

export { PILE_KEYS, pileOf, deckAnchor } from './pieces';

/** 一摞牌：卡背 + 厚度 + 张数 */
export function PileView({ p, onClick }: { p: Pile; onClick?: () => void }) {
  // 每 6 张一层，最多 7 层，模拟牌堆厚度
  const layers = p.count ? Math.min(7, Math.ceil(p.count / 6)) : 0;
  const lines = p.decks.length > 1 ? p.decks.map((d) => backDef(d).name).join('、') : '';
  return (
    <div class={`pile ${p.count ? '' : 'empty'}`} data-deck={p.key} data-decks={p.decks.join(' ')} data-count={p.count} style={{ '--layers': layers } as Record<string, number>}
      title={`${p.name}牌堆：还剩 ${p.count} 张${lines ? `（${lines}）` : ''}`} onClick={onClick}>
      <div class="pile-stack">
        {Array.from({ length: Math.max(0, layers - 1) }, (_, i) => <i class="pile-layer" style={{ '--i': layers - 1 - i } as Record<string, number>} />)}
        {p.count > 0 ? <CardBack deck={p.key} class="pile-top" /> : <i class="pile-slot" />}
        <b class="pile-n">{p.count}</b>
      </div>
      <small>{p.name}</small>
    </div>
  );
}

/** 牌堆架：放在右栏“局势”页顶部（替代原来的数字格子）。局势页开着时，抽牌动画从这里对应的那一摞飞出 */
export function DeckShelf({ view }: { view: GameView }) {
  return <div class="deck-shelf">{piles(view).map((p) => <PileView key={p.key} p={p} />)}</div>;
}
