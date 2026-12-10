// 界面素材（图标、卡背、立牌、标记物、成就奖励的徽章与纹理）的位图：Codex 按 scripts/artgen/ui-assets.json 画好后放在 public/art/ui/<kind>/<id>.webp，
// scripts/art-manifest.ts 把已有的登记进 ART_UI。没有位图的条目由代码里的手绘 SVG 顶上。
import { ART_UI } from './art-manifest';
import { artId, cardArt, charArt, hasCardArt, hasCharArt } from './art';

/** figures：不是冒险牌的对手和格子上的人物（哨兵、坑魔、铁匠、商人……）的形象插画，见 figureArt；badges：称号小徽章、边框装饰；textures：成就奖励外观的纹理（龙纹底座等）；medals：成就奖章（ach_<成就 id>）；finales：结局画面（<结局 id>） */
export type UiKind = 'icons' | 'tokens' | 'backs' | 'standees' | 'badges' | 'textures' | 'medals' | 'finales' | 'emblems' | 'scenes' | 'vignettes' | 'brand' | 'monsters' | 'tables' | 'figures';

/** 这张界面素材的位图是否已经生成 */
export const hasUi = (kind: UiKind, id: string) => ART_UI.has(`${kind}/${id}`);
export const uiArt = (kind: UiKind, id: string, thumb = false) => `/art/ui/${kind}/${id}${thumb ? '.t' : ''}.webp`;
/** 有位图就返回位图地址，否则 null */
export const uiArtIf = (kind: UiKind, id: string, thumb = false) => (hasUi(kind, id) ? uiArt(kind, id, thumb) : null);

/**
 * 不是冒险牌的对手 / 格子人物的形象（引擎里的 Foe.art、Decision.npc）：“|”隔开的候选，逐个试
 * figures/<id> 专属插画 → 同名卡牌插画 → 角色立绘；都没有返回 null
 */
export function figureArt(ref: string | undefined, thumb = false): string | null {
  for (const id of (ref ?? '').split('|').filter(Boolean)) {
    if (hasUi('figures', id)) return uiArt('figures', id, thumb);
    if (hasCardArt(id)) return cardArt(id, thumb);
    if (hasCharArt(id)) return charArt(id, thumb);
  }
  return null;
}

/** 同上的全身立牌：monsters/<id>（专属形象和敌人牌共用这一类）→ 角色立牌 standees/<id> */
export function figureStandee(ref: string | undefined): string | null {
  for (const id of (ref ?? '').split('|').filter(Boolean)) {
    if (hasUi('monsters', id)) return uiArt('monsters', id);
    if (hasUi('monsters', artId(id))) return uiArt('monsters', artId(id));
    if (hasUi('standees', id)) return uiArt('standees', id);
  }
  return null;
}
