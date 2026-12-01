// 插画路径：购买牌、护符牌共用冒险牌的插画
export function artId(id: string) {
  if (id.startsWith('p_')) return id.slice(2);
  if (id === 'talisman_card') return 'talisman';
  return id;
}
import { ART_CARDS, ART_CHARS } from './art-manifest';

export const hasCardArt = (id: string) => ART_CARDS.has(artId(id));
export const cardArt = (id: string, thumb = false) => `/art/cards/${artId(id)}${thumb ? '.t' : ''}.webp`;
/** 没有插画时的占位符号 */
export const TYPE_ICON: Record<string, string> = { event: '✷', enemy: '⚔', stranger: '☺', object: '⚒', magic: '✧', follower: '♞', place: '⌂', spell: '✦' };
/** 角色立绘是否已经生成 */
export const hasCharArt = (id: string) => ART_CHARS.has(id);
export const charArt = (id: string, thumb = false) => `/art/characters/${id}${thumb ? '.t' : ''}.webp`;

/** 座位颜色 */
export const SEAT_COLORS = ['#d9483b', '#3b7dd9', '#3fae5a', '#e0b030', '#9b59c9', '#e07a30'];

/** 图片加载失败时隐藏（插画还没生成） */
export const hideOnError = (e: Event) => ((e.currentTarget as HTMLElement).style.visibility = 'hidden');
