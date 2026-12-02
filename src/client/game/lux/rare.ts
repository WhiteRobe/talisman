// 稀有卡：魔法物品、护符、天命、圣物、龙王相关的牌。卡面上叠一层缓慢流动的金箔光泽（cardTilt 控制）。
import { CARD, DRACONIC_LORDS } from '../../../data';
import { isTalismanId } from '../../../engine/stats';

const RARE_DECKS = new Set(['talisman', 'destiny', 'relic', 'varthrax', 'cadorus', 'grilipus', 'draconic']);
const LORD_CARDS = new Set(DRACONIC_LORDS.map((l) => l.card));

export function isRare(id: string): boolean {
  const d = CARD[id];
  if (!d) return false;
  return d.type === 'magic' || RARE_DECKS.has(d.deck) || LORD_CARDS.has(id) || isTalismanId(id);
}
