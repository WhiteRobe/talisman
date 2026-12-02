// 各牌堆的专属卡背：先用手绘 SVG（底色 + 暗纹 + 金属双框 + 徽记 + 名签），Codex 画好位图（public/art/ui/backs/<id>.webp）后自动换成位图。
// 牌堆 id 与 src/data/types.ts 的 DeckId、state.decks 的键一致；少见的牌堆借用主题相近的卡背配色。
import { composeSvg, iconBody, svgUri } from '../icons';
import { hasUi, uiArt } from '../ui-art';

type Pattern = 'diamond' | 'stars' | 'bricks' | 'leaves' | 'peaks' | 'rays' | 'waves' | 'scales' | 'dots';
interface BackDef { name: string; c1: string; c2: string; frame: string; pattern: Pattern; emblem: string }

/** 有专属位图提示词的主要卡背（ui-assets.json 里 backs/<id>） */
export const BACKS: Record<string, BackDef> = {
  adventure: { name: '冒险', c1: '#2e5a3a', c2: '#0e2014', frame: '#e8c060', pattern: 'diamond', emblem: 'fight' },
  spell: { name: '法术', c1: '#3e2c78', c2: '#120a2e', frame: '#d0b8ff', pattern: 'stars', emblem: 'craft' },
  dungeon: { name: '地下城', c1: '#4e3e2c', c2: '#160e06', frame: '#c88a48', pattern: 'bricks', emblem: 'key' },
  city: { name: '城市', c1: '#7a2c1c', c2: '#2a0c06', frame: '#f0c860', pattern: 'diamond', emblem: 'castle' },
  woodland: { name: '林地', c1: '#3e6224', c2: '#10200a', frame: '#c8e080', pattern: 'leaves', emblem: 'tree' },
  highland: { name: '高地', c1: '#3e5068', c2: '#101a26', frame: '#e0e8f0', pattern: 'peaks', emblem: 'mountain' },
  harbinger: { name: '先驱者', c1: '#46104a', c2: '#0e0210', frame: '#c870ff', pattern: 'rays', emblem: 'harbinger' },
  nether: { name: '冥界', c1: '#18443a', c2: '#020c08', frame: '#80f0b0', pattern: 'waves', emblem: 'hex' },
  dragon: { name: '龙', c1: '#701410', c2: '#200404', frame: '#f0c040', pattern: 'scales', emblem: 'dragon' },
  varthrax: { name: '瓦斯拉克斯', c1: '#8a1a10', c2: '#240404', frame: '#ff9a70', pattern: 'scales', emblem: 'dragon' },
  cadorus: { name: '卡多鲁斯', c1: '#8a6a10', c2: '#2a1c02', frame: '#fff0a0', pattern: 'scales', emblem: 'dragon' },
  grilipus: { name: '格里利普斯', c1: '#1e6a3a', c2: '#04200c', frame: '#a0f0b0', pattern: 'scales', emblem: 'dragon' },
  talisman: { name: '护符', c1: '#7a5414', c2: '#2a1804', frame: '#fff0a0', pattern: 'rays', emblem: 'talisman' },
  purchase: { name: '购买', c1: '#5e3c1a', c2: '#20120a', frame: '#e8c060', pattern: 'dots', emblem: 'buy' },
  quest: { name: '任务', c1: '#5e1a1a', c2: '#1c0606', frame: '#ecd0a0', pattern: 'diamond', emblem: 'quest' },
  denizen: { name: '居民', c1: '#4a4a52', c2: '#16161a', frame: '#c8c8d8', pattern: 'bricks', emblem: 'denizen' },
  treasure: { name: '宝藏', c1: '#6a4a10', c2: '#1e1204', frame: '#ffe080', pattern: 'dots', emblem: 'reward' },
  deep: { name: '深渊', c1: '#2a2a4a', c2: '#06060e', frame: '#a0a8ff', pattern: 'waves', emblem: 'gate' },
};
/** 其余牌堆借用的卡背：[借谁的配色, 徽记] */
const ALIAS: Record<string, [string, string, string]> = {
  ctalisman: ['talisman', 'talisman', '护符'], relic: ['highland', 'crown', '圣物'], armoury: ['city', 'object', '军械库'], pet: ['city', 'follower', '宠物'],
  emporium: ['city', 'magic', '魔法商行'], potion: ['city', 'heal', '药水'], stables: ['city', 'move', '马厩'], wanted: ['city', 'target', '通缉令'],
  alignment: ['purchase', 'neutral', '阵营'], path: ['woodland', 'move', '路途'], destiny: ['woodland', 'fate', '天命'], terrain: ['dragon', 'fire', '地形'],
  reward: ['treasure', 'reward', '奖励'], omen: ['harbinger', 'harbinger', '预兆'], time: ['spell', 'fate_dark', '时间'], lycanthrope: ['harbinger', 'werewolf', '狼化'],
  bridge: ['deep', 'bridge', '桥'], tunnel: ['deep', 'key', '隧道'], remnant: ['denizen', 'reward', '遗物'], ending: ['talisman', 'crown', '结局'], draconic: ['dragon', 'dragon', '龙主'],
};
export const backDef = (deck: string): BackDef => {
  if (BACKS[deck]) return BACKS[deck];
  const a = ALIAS[deck];
  return a ? { ...BACKS[a[0]], emblem: a[1], name: a[2] } : BACKS.adventure;
};
/** 位图用哪一张：主要卡背有自己的位图，借用的牌堆用被借的那张 */
const bitmapId = (deck: string) => (BACKS[deck] ? deck : ALIAS[deck]?.[0] ?? 'adventure');

const W = 120, H = 168;
function pattern(p: Pattern, c: string): string {
  const s = `stroke="${c}" stroke-opacity=".22" fill="none"`;
  switch (p) {
    case 'diamond': return `<pattern id="pt" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M8 0L16 8 8 16 0 8z" ${s} stroke-width="1.2"/><circle cx="8" cy="8" r="1.2" fill="${c}" fill-opacity=".25"/></pattern>`;
    case 'stars': return `<pattern id="pt" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M5 2l1 3 3 1-3 1-1 3-1-3-3-1 3-1zM16 12l.7 2.3 2.3.7-2.3.7-.7 2.3-.7-2.3-2.3-.7 2.3-.7z" fill="${c}" fill-opacity=".3"/></pattern>`;
    case 'bricks': return `<pattern id="pt" width="24" height="14" patternUnits="userSpaceOnUse"><path d="M0 .5h24M0 7.5h24M12 .5v7M0 7.5v7M24 7.5v7" ${s} stroke-width="1.2"/></pattern>`;
    case 'leaves': return `<pattern id="pt" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M4 16C4 9 9 4 16 4 16 11 11 16 4 16zM4 16L16 4" ${s} stroke-width="1.1"/></pattern>`;
    case 'peaks': return `<pattern id="pt" width="20" height="12" patternUnits="userSpaceOnUse"><path d="M0 11L5 3 10 11 15 3 20 11" ${s} stroke-width="1.2"/></pattern>`;
    case 'rays': return `<pattern id="pt" width="${W}" height="${H}" patternUnits="userSpaceOnUse">${Array.from({ length: 24 }, (_, i) => { const a = (i * Math.PI) / 12; return `<path d="M60 84L${(60 + Math.cos(a) * 140).toFixed(1)} ${(84 + Math.sin(a) * 140).toFixed(1)}" ${s} stroke-width="${i % 2 ? 1 : 3}"/>`; }).join('')}</pattern>`;
    case 'waves': return `<pattern id="pt" width="24" height="12" patternUnits="userSpaceOnUse"><path d="M0 6c4-5 8-5 12 0s8 5 12 0" ${s} stroke-width="1.2"/></pattern>`;
    case 'scales': return `<pattern id="pt" width="16" height="12" patternUnits="userSpaceOnUse"><path d="M0 0a8 8 0 0 0 16 0M-8 6a8 8 0 0 0 16 0M8 6a8 8 0 0 0 16 0" ${s} stroke-width="1.2"/></pattern>`;
    default: return `<pattern id="pt" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="1.6" fill="${c}" fill-opacity=".25"/></pattern>`;
  }
}

/** 卡背 SVG 文本（120×168） */
export function backSvg(deck: string): string {
  const d = backDef(deck);
  const corner = (x: number, y: number) => `<path d="M${x} ${y - 5}l5 5-5 5-5-5z" fill="${d.frame}" stroke="#1a0e04" stroke-width="1"/>`;
  const body = `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="9" fill="url(#bk)" stroke="#120a04" stroke-width="2"/>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="9" fill="url(#pt)"/><rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="9" fill="url(#vg)"/>
<rect x="7" y="7" width="${W - 14}" height="${H - 14}" rx="6" fill="none" stroke="#120a04" stroke-width="4.5"/><rect x="7" y="7" width="${W - 14}" height="${H - 14}" rx="6" fill="none" stroke="${d.frame}" stroke-width="2.2"/>
<rect x="12" y="12" width="${W - 24}" height="${H - 24}" rx="4" fill="none" stroke="${d.frame}" stroke-opacity=".55" stroke-width=".9"/>
${corner(12, 12)}${corner(W - 12, 12)}${corner(12, H - 12)}${corner(W - 12, H - 12)}
<path d="M60 20l5 7h-10zM60 148l5-7h-10z" fill="${d.frame}" stroke="#1a0e04" stroke-width="1"/>
<circle cx="60" cy="76" r="33" fill="url(#md)" stroke="#120a04" stroke-width="5"/><circle cx="60" cy="76" r="33" fill="none" stroke="${d.frame}" stroke-width="2.6"/><circle cx="60" cy="76" r="28" fill="none" stroke="${d.frame}" stroke-opacity=".5" stroke-width=".8" stroke-dasharray="2 3"/>
<g transform="translate(40 56) scale(1.25)">${iconBody(d.emblem)}</g>
<path d="M22 124h76l-5 7 5 7H22l5-7z" fill="#1a0e06" fill-opacity=".85" stroke="${d.frame}" stroke-width="1.4"/>
<text x="60" y="135.5" text-anchor="middle" font-family="Songti SC, STSong, Noto Serif SC, serif" font-weight="700" font-size="${d.name.length > 4 ? 10 : 12.5}" fill="${d.frame}" letter-spacing="1">${d.name}</text>`;
  const defs = `<linearGradient id="bk" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="${d.c1}"/><stop offset="1" stop-color="${d.c2}"/></linearGradient>
<radialGradient id="vg" cx=".5" cy=".45" r=".7"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
<radialGradient id="md" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="${d.c1}"/><stop offset="1" stop-color="#0a0604"/></radialGradient>${pattern(d.pattern, d.frame)}`;
  return composeSvg(body, W, H, defs);
}

const cache = new Map<string, string>();
/** 卡背图片地址：有 Codex 位图用位图，否则用手绘 SVG */
export function backUrl(deck: string, thumb = false): string {
  const id = bitmapId(deck);
  if (hasUi('backs', id)) return uiArt('backs', id, thumb);
  let u = cache.get(deck);
  if (!u) cache.set(deck, (u = svgUri(backSvg(deck))));
  return u;
}

/** 一张卡背（宽度由外层或 width 决定，高宽比 7:5） */
export function CardBack({ deck, width, class: cls }: { deck: string; width?: number | string; class?: string }) {
  return <i class={`card-back${cls ? ' ' + cls : ''}`} data-back={deck} title={`${backDef(deck).name}牌堆`}
    style={{ backgroundImage: `url("${backUrl(deck, typeof width === 'number' && width <= 60)}")`, ...(width !== undefined ? { width: typeof width === 'number' ? `${width}px` : width } : {}) }} />;
}
