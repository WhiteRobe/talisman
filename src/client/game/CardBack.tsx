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

/**
 * 卡背主题（成就奖励）：换底色、暗纹、边框颜色，再加一层主题装饰；各牌堆的徽记和名字保留，牌堆照样认得出。
 * 主题纹理位图（textures/back_<主题>）画好后垫在底下，SVG 只画徽记、边框和名签。
 */
type Deco = 'foil' | 'moon' | 'frost' | 'glow' | 'orbit' | 'crown' | 'sun' | 'vine' | 'vortex' | 'fire' | 'eye' | null;
export const BACK_THEMES: Record<string, { c1: string; c2: string; frame: string; pattern: Pattern; deco: Deco }> = {
  gilded: { c1: '#6a1a14', c2: '#2a0806', frame: '#ffd860', pattern: 'diamond', deco: 'foil' },
  bloodmoon: { c1: '#5a0a14', c2: '#120206', frame: '#ffa898', pattern: 'stars', deco: 'moon' },
  frost: { c1: '#3a7aa8', c2: '#0a2238', frame: '#eaf8ff', pattern: 'diamond', deco: 'frost' },
  dragon: { c1: '#1e5a34', c2: '#06200f', frame: '#f0c040', pattern: 'scales', deco: null },
  nether: { c1: '#0e2a20', c2: '#020806', frame: '#80f0b0', pattern: 'waves', deco: 'glow' },
  celestial: { c1: '#1a2a6a', c2: '#04081e', frame: '#ffe8a0', pattern: 'stars', deco: 'orbit' },
  royal: { c1: '#5a1a4a', c2: '#1a0614', frame: '#ffd860', pattern: 'dots', deco: 'crown' },
  sun: { c1: '#c86a1a', c2: '#4a1a06', frame: '#fff0a0', pattern: 'rays', deco: 'sun' },
  sylvan: { c1: '#3a5a24', c2: '#0e1e08', frame: '#d8e890', pattern: 'leaves', deco: 'vine' },
  abyss: { c1: '#2e1a4a', c2: '#04020a', frame: '#b8a0ff', pattern: 'waves', deco: 'vortex' },
  flame: { c1: '#8a2a0a', c2: '#1a0402', frame: '#ffc860', pattern: 'diamond', deco: 'fire' },
  doom: { c1: '#4a4458', c2: '#0e0a14', frame: '#d8b0ff', pattern: 'rays', deco: 'eye' },
  // 商店专属
  tide: { c1: '#1a7a7a', c2: '#04201e', frame: '#a8fff0', pattern: 'waves', deco: 'glow' },
  harvest: { c1: '#b8862a', c2: '#3a2408', frame: '#fff0b0', pattern: 'leaves', deco: 'vine' },
  twilight: { c1: '#3a2a7a', c2: '#0a0620', frame: '#ffd0f0', pattern: 'stars', deco: 'orbit' },
  ivory: { c1: '#efe6d0', c2: '#a8946a', frame: '#c8900a', pattern: 'diamond', deco: 'foil' },
};

const W = 120, H = 168;

/** 主题装饰：画在底纹之上、徽记之下 */
function decoSvg(deco: Deco, c: string): string {
  switch (deco) {
    case 'foil': return `<path d="M14 40 Q14 14 40 14 M106 40 Q106 14 80 14 M14 128 Q14 154 40 154 M106 128 Q106 154 80 154" fill="none" stroke="${c}" stroke-width="1.6" stroke-opacity=".8"/>
<path d="M20 36 Q22 22 36 20 M100 36 Q98 22 84 20 M20 132 Q22 146 36 148 M100 132 Q98 146 84 148" fill="none" stroke="${c}" stroke-width=".8" stroke-opacity=".6"/>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="9" fill="url(#th-sheen)"/>`;
    case 'moon': return `<circle cx="60" cy="76" r="50" fill="url(#th-moon)"/><circle cx="60" cy="76" r="44" fill="none" stroke="#ff7a6a" stroke-opacity=".35" stroke-width="1"/>`;
    case 'frost': return `${[[18, 18], [102, 18], [18, 150], [102, 150]].map(([x, y]) => `<g transform="translate(${x} ${y})" stroke="#ffffff" stroke-opacity=".75" stroke-width="1.1">${[0, 60, 120].map((a) => `<path d="M0 -9 V9 M-3 -6 L0 -3 L3 -6 M-3 6 L0 3 L3 6" transform="rotate(${a})"/>`).join('')}</g>`).join('')}
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="9" fill="url(#th-frost)"/>`;
    case 'glow': return `<circle cx="60" cy="76" r="40" fill="none" stroke="${c}" stroke-width="6" stroke-opacity=".25"/><circle cx="60" cy="76" r="46" fill="none" stroke="${c}" stroke-width="2" stroke-opacity=".35" stroke-dasharray="4 6"/>
<rect x="5" y="5" width="${W - 10}" height="${H - 10}" rx="7" fill="none" stroke="${c}" stroke-width="5" stroke-opacity=".18"/>`;
    case 'orbit': return `<ellipse cx="60" cy="76" rx="52" ry="18" fill="none" stroke="${c}" stroke-opacity=".55" stroke-width="1" transform="rotate(-24 60 76)"/><ellipse cx="60" cy="76" rx="50" ry="14" fill="none" stroke="${c}" stroke-opacity=".4" stroke-width=".8" transform="rotate(30 60 76)"/>
<circle cx="18" cy="62" r="2.4" fill="${c}"/><circle cx="104" cy="96" r="1.8" fill="${c}"/><circle cx="96" cy="40" r="1.4" fill="#fff"/>`;
    case 'sun': return `<circle cx="60" cy="76" r="48" fill="url(#th-sun)"/>${Array.from({ length: 16 }, (_, i) => { const a = (i * Math.PI) / 8; const r1 = 40, r2 = i % 2 ? 50 : 56; return `<path d="M${(60 + Math.cos(a - 0.08) * r1).toFixed(1)} ${(76 + Math.sin(a - 0.08) * r1).toFixed(1)} L${(60 + Math.cos(a) * r2).toFixed(1)} ${(76 + Math.sin(a) * r2).toFixed(1)} L${(60 + Math.cos(a + 0.08) * r1).toFixed(1)} ${(76 + Math.sin(a + 0.08) * r1).toFixed(1)} Z" fill="${c}" fill-opacity=".55"/>`; }).join('')}`;
    case 'vine': return [[14, 14, 0], [106, 14, 90], [106, 154, 180], [14, 154, 270]].map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r})" fill="none" stroke="${c}" stroke-opacity=".75" stroke-width="1.2"><path d="M2 2 C14 4 18 14 30 16 M2 2 C4 14 14 18 16 30"/><path d="M14 6 q5 -5 9 0 q-4 5 -9 0Z M6 14 q-5 5 0 9 q5 -4 0 -9Z M24 13 q4 -4 7 0 q-3 4 -7 0Z" fill="${c}" fill-opacity=".45"/></g>`).join('');
    case 'vortex': return `${[46, 36, 26, 16].map((r, i) => `<path d="M${60 + r} 76 A${r} ${r * 0.9} 0 1 1 ${60 - r * 0.6} ${76 - r * 0.7}" fill="none" stroke="${c}" stroke-opacity="${(0.2 + i * 0.12).toFixed(2)}" stroke-width="${1.6 - i * 0.2}" transform="rotate(${i * 40} 60 76)"/>`).join('')}<circle cx="60" cy="76" r="40" fill="url(#th-abyss)"/>`;
    case 'fire': return `<path d="M1 168 V120 C10 132 14 110 22 118 C30 100 34 124 42 108 C50 92 52 122 60 104 C68 88 72 120 78 106 C86 92 90 120 98 110 C106 100 110 124 119 116 V168 Z" fill="url(#th-fire)"/><path d="M1 1 V26 C14 18 20 30 32 20 C44 10 50 26 60 16 C70 6 76 24 88 16 C100 8 108 22 119 18 V1Z" fill="url(#th-fire2)" fill-opacity=".55"/>`;
    case 'eye': return `<path d="M8 40 L30 46 L20 60 L40 58 L34 76 M112 40 L92 48 L100 62 L80 58 L88 78 M10 130 L32 120 L26 108 M110 130 L88 122 L96 108" fill="none" stroke="${c}" stroke-opacity=".5" stroke-width="1.2"/>
<path d="M22 76 Q60 36 98 76 Q60 116 22 76Z" fill="#000" fill-opacity=".35" stroke="${c}" stroke-opacity=".6" stroke-width="1.4"/>`;
    case 'crown': return [[22, 24], [98, 24], [22, 146], [98, 146]].map(([x, y]) => `<path transform="translate(${x - 8} ${y - 6})" d="M1 11 L2 3 L5.5 7 L8 1 L10.5 7 L14 3 L15 11 Z" fill="${c}" stroke="#1a0e04" stroke-width=".8"/>`).join('');
    default: return '';
  }
}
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

/** 卡背 SVG 文本（120×168）。theme：卡背主题；overlay：只画徽记、边框、名签（垫在主题纹理位图上面用） */
export function backSvg(deck: string, theme?: string, overlay = false): string {
  const th = theme ? BACK_THEMES[theme] : undefined;
  const d = th ? { ...backDef(deck), c1: th.c1, c2: th.c2, frame: th.frame, pattern: th.pattern } : backDef(deck);
  const corner = (x: number, y: number) => `<path d="M${x} ${y - 5}l5 5-5 5-5-5z" fill="${d.frame}" stroke="#1a0e04" stroke-width="1"/>`;
  const ground = overlay ? `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="9" fill="none" stroke="#120a04" stroke-width="2"/>` : `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="9" fill="url(#bk)" stroke="#120a04" stroke-width="2"/>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="9" fill="url(#pt)"/><rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="9" fill="url(#vg)"/>${th ? decoSvg(th.deco, d.frame) : ''}`;
  const body = `${ground}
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
<radialGradient id="md" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="${d.c1}"/><stop offset="1" stop-color="#0a0604"/></radialGradient>${pattern(d.pattern, d.frame)}${th ? THEME_DEFS : ''}`;
  return composeSvg(body, W, H, defs);
}

const THEME_DEFS = `<linearGradient id="th-sheen" x1="0" y1="0" x2="1" y2="1"><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset=".45" stop-color="#fff6c0" stop-opacity=".22"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></linearGradient>
<radialGradient id="th-moon" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff5a4a" stop-opacity=".9"/><stop offset=".7" stop-color="#a0101a" stop-opacity=".7"/><stop offset="1" stop-color="#a0101a" stop-opacity="0"/></radialGradient>
<radialGradient id="th-frost" cx=".5" cy=".5" r=".72"><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#ffffff" stop-opacity=".55"/></radialGradient>
<radialGradient id="th-sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6c0" stop-opacity=".9"/><stop offset=".6" stop-color="#ffb040" stop-opacity=".5"/><stop offset="1" stop-color="#ff8a20" stop-opacity="0"/></radialGradient>
<radialGradient id="th-abyss" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000" stop-opacity=".95"/><stop offset=".7" stop-color="#1a0a3a" stop-opacity=".5"/><stop offset="1" stop-color="#1a0a3a" stop-opacity="0"/></radialGradient>
<linearGradient id="th-fire" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffe080" stop-opacity=".95"/><stop offset=".4" stop-color="#ff7a1a" stop-opacity=".8"/><stop offset="1" stop-color="#a0200a" stop-opacity=".2"/></linearGradient>
<linearGradient id="th-fire2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7a1a"/><stop offset="1" stop-color="#a0200a" stop-opacity="0"/></linearGradient>`;

const cache = new Map<string, string>();
/** 卡背的 CSS background-image（可能是两层）：theme 是卡背主题（经典 = 不换）；主题纹理位图画好后垫在 SVG 底下 */
export function backImage(deck: string, thumb = false, theme?: string): string {
  if (theme && BACK_THEMES[theme]) {
    const tex = hasUi('textures', `back_${theme}`);
    const key = `${deck}|${theme}|${tex ? 1 : 0}`;
    let u = cache.get(key);
    if (!u) cache.set(key, (u = svgUri(backSvg(deck, theme, tex))));
    return tex ? `url("${u}"), url("${uiArt('textures', `back_${theme}`)}")` : `url("${u}")`;
  }
  return `url("${backUrl(deck, thumb)}")`;
}

/** 经典卡背的图片地址：有 Codex 位图用位图，否则用手绘 SVG */
export function backUrl(deck: string, thumb = false): string {
  const id = bitmapId(deck);
  if (hasUi('backs', id)) return uiArt('backs', id, thumb);
  let u = cache.get(deck);
  if (!u) cache.set(deck, (u = svgUri(backSvg(deck))));
  return u;
}

/** 一张卡背（宽度由外层或 width 决定，高宽比 7:5）。theme：卡背主题（成就奖励，调用方传自己装备的；只影响自己看到的画面） */
export function CardBack({ deck, width, class: cls, theme: th }: { deck: string; width?: number | string; class?: string; theme?: string }) {
  return <i class={`card-back${cls ? ' ' + cls : ''}`} data-back={deck} title={`${backDef(deck).name}牌堆`}
    style={{ backgroundImage: backImage(deck, typeof width === 'number' && width <= 60, th), ...(width !== undefined ? { width: typeof width === 'number' ? `${width}px` : width } : {}) }} />;
}
