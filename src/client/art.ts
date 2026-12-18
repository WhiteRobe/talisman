import { ART_CARDS, ART_CHARS } from './art-manifest';

/**
 * 插画路径：自己有图就用自己的；购买牌、护符牌共用冒险牌的插画；扩展里重复收录的牌（_d / _h / _adv / _7 这类收录后缀）
 * 逐段去掉后缀，用基础卡的插画；术士任务牌（收割者 / 霜冻边境，大灾变的 q_cx_ 各有插画）共用一张通用任务图。
 */
export function artId(id: string) {
  if (ART_CARDS.has(id)) return id;
  if (id.startsWith('p_')) return id.slice(2);
  if (id === 'talisman_card') return 'talisman';
  if (id.startsWith('goblin_marauders_')) return 'goblin_marauders_5';
  if (id === 'neutral_alignment_s') return 'neutral_alignment';
  if (id.startsWith('q_') && !id.startsWith('q_cx_')) return 'warlock_quest';
  for (let j = id, m: RegExpMatchArray | null; (m = j.match(/^(.+)_(?:[a-z]|adv|\d+)$/)); ) {
    j = m[1];
    if (ART_CARDS.has(j)) return j;
  }
  return id;
}

export const hasCardArt = (id: string) => ART_CARDS.has(artId(id));
export const cardArt = (id: string, thumb = false) => `/art/cards/${artId(id)}${thumb ? '.t' : ''}.webp`;
/** 没有插画时的占位符号 */
export const TYPE_ICON: Record<string, string> = { event: '✷', enemy: '⚔', stranger: '☺', object: '⚒', magic: '✧', follower: '♞', place: '⌂', spell: '✦', denizen: '♜' };
/** 角色立绘是否已经生成 */
export const hasCharArt = (id: string) => ART_CHARS.has(id);
export const charArt = (id: string, thumb = false) => `/art/characters/${id}${thumb ? '.t' : ''}.webp`;
/** 角色替换立绘（成就奖励）是否已经画好：public/art/characters/<角色>_<变体>.webp */
export const hasVariantArt = (id: string, variant?: string) => !!variant && ART_CHARS.has(`${id}_${variant}`);
/** 角色立绘，带替换立绘变体：变体的图还没画好时自动用默认立绘 */
export const charArtV = (id: string, variant?: string, thumb = false) => (hasVariantArt(id, variant) ? charArt(`${id}_${variant}`, thumb) : charArt(id, thumb));

/** 座位颜色 */
export const SEAT_COLORS = ['#d9483b', '#3b7dd9', '#3fae5a', '#e0b030', '#9b59c9', '#e07a30'];

/** 图片加载失败时隐藏（插画还没生成） */
export const hideOnError = (e: Event) => ((e.currentTarget as HTMLElement).style.visibility = 'hidden');
