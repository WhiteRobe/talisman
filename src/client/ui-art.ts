// 界面素材（图标、卡背、立牌、标记物、成就奖励的徽章与纹理）的位图：Codex 按 scripts/artgen/ui-assets.json 画好后放在 public/art/ui/<kind>/<id>.webp，
// scripts/art-manifest.ts 把已有的登记进 ART_UI。没有位图的条目由代码里的手绘 SVG 顶上。
import { ART_UI } from './art-manifest';

/** badges：称号小徽章、边框装饰；textures：成就奖励外观的纹理（龙纹底座等）；medals：成就奖章（ach_<成就 id>）；finales：结局画面（<结局 id>） */
export type UiKind = 'icons' | 'tokens' | 'backs' | 'standees' | 'badges' | 'textures' | 'medals' | 'finales' | 'emblems' | 'scenes' | 'vignettes' | 'brand' | 'monsters' | 'tables';

/** 这张界面素材的位图是否已经生成 */
export const hasUi = (kind: UiKind, id: string) => ART_UI.has(`${kind}/${id}`);
export const uiArt = (kind: UiKind, id: string, thumb = false) => `/art/ui/${kind}/${id}${thumb ? '.t' : ''}.webp`;
/** 有位图就返回位图地址，否则 null */
export const uiArtIf = (kind: UiKind, id: string, thumb = false) => (hasUi(kind, id) ? uiArt(kind, id, thumb) : null);
