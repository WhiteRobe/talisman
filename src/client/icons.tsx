// 统一图标集：手绘金属 / 羊皮纸风的 SVG（32×32），替换界面里表示游戏概念的 emoji 和符号。
// 用法：<Icon name="str" />（HTML 里）、<SvgIcon name="fire" x y size />（版图 SVG 里）、CSS 里 var(--tli-<name>)。
// Codex 画好位图（public/art/ui/icons|tokens/<name>.webp，清单 scripts/artgen/ui-assets.json）后自动改用位图。
import { hasUi, uiArt, type UiKind } from './ui-art';

// ---------------- 画笔 ----------------
/** 渐变色板：上亮下暗，模拟金属 / 珐琅 / 皮革的受光 */
const PAL: Record<string, string[]> = {
  gold: ['#fff4c0', '#f0c440', '#a06a12'],
  steel: ['#ffffff', '#b4bcc6', '#525a66'],
  bronze: ['#f6d0a0', '#b97c3c', '#5c3414'],
  leather: ['#c89060', '#8a5228', '#4a2810'],
  blood: ['#ffb09a', '#d8382a', '#6a0c06'],
  azure: ['#c8e8ff', '#3c84d4', '#0c3066'],
  arcane: ['#f0d8ff', '#9450d0', '#3a1060'],
  emerald: ['#c8f8d0', '#30a060', '#0c4a22'],
  parch: ['#fffaea', '#ecd6a0', '#b08848'],
  bone: ['#fffdf4', '#e8dcc0', '#9a8a68'],
  ebony: ['#7a6a5a', '#2e2218', '#0c0804'],
  stone: ['#e4e0d8', '#9a948a', '#4a4640'],
  wood: ['#d8a468', '#9a6430', '#4e2c10'],
  flame: ['#e8400c', '#ffa020', '#fff0a0'],
  moon: ['#f4f8ff', '#a8b8d8', '#3c4a70'],
  moss: ['#b8c890', '#5a7040', '#22301a'],
  skin: ['#fbe2c0', '#dcae80', '#8a5a30'],
  fur: ['#d0c0a8', '#7a6450', '#2e2218'],
  frog: ['#c8e890', '#5a9a3a', '#1e4a14'],
  void: ['#c890ff', '#5a1a90', '#1a0430'],
  ivory: ['#ffffff', '#f4ecd8', '#c8b890'],
};
const grad = (id: string) => {
  const [a, b, c] = PAL[id];
  return `<linearGradient id="g-${id}" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
};
const F = (id: string) => `fill="url(#g-${id})"`;
/** 墨线描边 */
const O = 'stroke="#24160a" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"';
const O1 = 'stroke="#24160a" stroke-width="1" stroke-linejoin="round" stroke-linecap="round"';
/** 高光笔触 */
const HL = (d: string, w = 1.1) => `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="${w}" stroke-linecap="round"/>`;
/** 先粗黑描、再细彩描的“双线”笔触（风、箭头、勾叉等） */
const DUO = (d: string, color: string, w = 2.4) => `<path d="${d}" fill="none" stroke="#24160a" stroke-width="${w + 2}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** n 角星 / 光芒 */
const star = (cx: number, cy: number, r1: number, r2: number, n: number, rot = -90) =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = ((rot + (i * 180) / n) * Math.PI) / 180;
    const r = i % 2 ? r2 : r1;
    return `${(cx + Math.cos(a) * r).toFixed(2)},${(cy + Math.sin(a) * r).toFixed(2)}`;
  }).join(' ');
const sword = (rot: number) => `<g transform="rotate(${rot} 16 16)">
<path d="M16 1.5l2.2 3.2V19h-4.4V4.7z" ${F('steel')} ${O}/><path d="M16 4.5V18" stroke="#6a7480" stroke-width=".8"/>
<rect x="10.3" y="18.6" width="11.4" height="2.8" rx="1.4" ${F('gold')} ${O1}/><rect x="15" y="21.4" width="2" height="5" fill="#6a3a1a" ${O1}/><circle cx="16" cy="28" r="1.8" ${F('gold')} ${O1}/></g>`;
const pip = (x: number, y: number, r = 1.3, c = '#a01a10') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;

// ---------------- 图标 ----------------
/** 名称 → [中文名, SVG 内容（viewBox 0 0 32 32）] */
const ICON_DEFS: Record<string, [string, string]> = {
  // 属性与资源
  str: ['力量', `<rect x="9.5" y="22" width="13" height="8" rx="2" ${F('steel')} ${O}/><path d="M10 25h12M10 27.6h12" stroke="#24160a" stroke-width=".9"/>
<rect x="7" y="9" width="18.5" height="14.5" rx="4.5" ${F('steel')} ${O}/>
${[7, 11.6, 16.2, 20.8].map((x) => `<rect x="${x}" y="5.5" width="4.7" height="9.5" rx="2.35" ${F('steel')} ${O1}/><rect x="${x + 0.9}" y="6.4" width="2.9" height="2.6" rx="1" ${F('blood')}/>`).join('')}
<rect x="6.5" y="15" width="13" height="5.2" rx="2.6" ${F('steel')} ${O1}/>${HL('M8.5 16.4h8')}${HL('M23.8 12v8', .8)}`],
  craft: ['技巧', `<polygon points="${star(16, 16, 14, 4.2, 4)}" ${F('azure')} ${O}/><polygon points="${star(16, 16, 9, 2.4, 4)}" fill="#e8f6ff" opacity=".55"/><circle cx="16" cy="16" r="2.1" fill="#fff"/>
<polygon points="${star(25.5, 6.5, 3.4, 1.1, 4)}" ${F('gold')} ${O1}/><polygon points="${star(6.5, 25.5, 2.4, .8, 4)}" ${F('gold')} ${O1}/>`],
  life: ['生命', `<path d="M16 28.5C9 23.5 3.5 18.8 3.5 12.2 3.5 8 6.6 5 10.4 5c2.5 0 4.4 1.3 5.6 3.2C17.2 6.3 19.1 5 21.6 5c3.8 0 6.9 3 6.9 7.2 0 6.6-5.5 11.3-12.5 16.3z" ${F('blood')} ${O}/>${HL('M7.6 11.2c.3-2 1.7-3.2 3.4-3.2', 1.6)}${HL('M21.5 8.4c1.4.1 2.6.9 3.2 2.2', .8)}`],
  fate: ['命运', `<polygon points="${star(16, 16.5, 14, 6, 5)}" ${F('arcane')} ${O}/>${HL('M16 7.5l2.3 4.8 4.8.6')}<circle cx="16" cy="16.5" r="1.8" fill="#fff" opacity=".85"/>`],
  fate_light: ['光明命运', `<polygon points="${star(16, 16, 15, 9.5, 12)}" ${F('gold')} ${O1}/><circle cx="16" cy="16" r="7.4" ${F('gold')} ${O}/><circle cx="16" cy="16" r="4.6" fill="#fffbe0" opacity=".75"/>`],
  fate_dark: ['黑暗命运', `<path d="M21 4A13 13 0 1 0 28 21A10 10 0 0 1 21 4Z" ${F('moon')} ${O}/><polygon points="${star(24.5, 10.5, 3.4, 1.1, 4)}" fill="#e8f0ff" ${O1}/>${HL('M8 12c.8-2.6 2.6-4.6 5-5.6')}`],
  gold: ['金币', [23, 18.5, 14].map((y, i) => `<path d="M${6 + i - 1} ${y}v2.8a10 3.5 0 0 0 20 0V${y}" fill="#a06a12" ${O}/><ellipse cx="${16 + i - 1}" cy="${y}" rx="10" ry="3.5" ${F('gold')} ${O}/>`).join('') + `<ellipse cx="17" cy="14" rx="6" ry="1.9" fill="none" stroke="#a06a12" stroke-width="1"/>${HL('M10 13c1.2-.9 3-1.4 5-1.5')}`],
  talisman: ['护符', `${DUO('M8 2.5c1 5 4 8.2 8 8.2s7-3.2 8-8.2', '#e0b040', 1.4)}<rect x="14" y="9.5" width="4" height="4" rx="1" ${F('gold')} ${O1}/>
<circle cx="16" cy="21" r="8.6" ${F('gold')} ${O}/><circle cx="16" cy="21" r="6" ${F('ebony')} stroke="#a06a12" stroke-width="1"/><path d="M16 16.2l4 4.8-4 4.8-4-4.8z" ${F('blood')} ${O1}/>${HL('M14.6 18.4l1.4-1.6')}`],
  object: ['物品', `${DUO('M8.5 27.5L20 12', '#9a6430', 2.6)}<polygon points="28.66,12.42 25.54,16.58 14.34,8.18 17.46,4.02" ${F('steel')} ${O}/><path d="M21.5 10.3l-1.2 1.6" stroke="#24160a" stroke-width="1"/><circle cx="8.3" cy="27.8" r="1.9" ${F('gold')} ${O1}/>${HL('M17.8 5.3l9.5 7')}`],
  magic: ['魔法物品', `<ellipse cx="16" cy="21" rx="9" ry="7.5" fill="none" stroke="#24160a" stroke-width="4.6"/><ellipse cx="16" cy="21" rx="9" ry="7.5" fill="none" stroke="#f0c440" stroke-width="2.6"/>${HL('M8.6 18.5c.8-2 2.2-3.4 4-4.2', .9)}
<path d="M11.5 13.5h9l-1.5 3h-6z" ${F('gold')} ${O1}/><path d="M10 8.5l3-4h6l3 4-6 6.5z" ${F('arcane')} ${O1}/><path d="M10 8.5h12M13 4.5l3 4 3-4M16 8.5v6.5" fill="none" stroke="#f4e0ff" stroke-opacity=".65" stroke-width=".8"/>
<polygon points="${star(26, 5, 3, 1, 4)}" ${F('gold')} ${O1}/>`],
  follower: ['随从', `<rect x="7.5" y="26.3" width="18" height="3.6" rx="1.2" ${F('bronze')} ${O}/><path d="M9 26.5h15l-1-4.5c3-3.5 4-8.5 2.2-13C23.5 5 20 2.5 15.5 2.6L13 .8l-.8 3.6C9.6 5.6 7.5 8.4 6.8 11.4c-.3 1.3.6 2.4 1.9 2.4h2.6c1.4 0 2.8-.6 3.8-1.6-.6 3.6-3 6.4-5.1 9.3z" ${F('bronze')} ${O}/>
<circle cx="13.4" cy="7.6" r="1.1" fill="#24160a"/><circle cx="8.8" cy="11.6" r=".6" fill="#24160a"/><path d="M17 3.6c2.5 1.2 5 3.6 5.6 7.5M18.5 6.5c1.5 1 2.6 2.4 3 4" fill="none" stroke="#5c3414" stroke-width="1"/>${HL('M10 10c.6-2 1.8-3.4 3.4-4.2')}`],
  spell: ['法术', `<rect x="8" y="6" width="16" height="20" ${F('parch')} ${O}/><rect x="6" y="3.5" width="20" height="4.4" rx="2.2" ${F('parch')} ${O}/><rect x="6" y="24.2" width="20" height="4.4" rx="2.2" ${F('parch')} ${O}/>
<path d="M11 11h10M11 20.5h10" stroke="#b08848" stroke-width="1"/><polygon points="${star(16, 15.8, 6, 1.9, 4)}" ${F('arcane')} ${O1}/><circle cx="16" cy="15.8" r="1.2" fill="#fff"/>`],
  trophy: ['战利品', `<path d="M9 6.5H5.5c0 4 1.5 6 4.5 6.5M23 6.5h3.5c0 4-1.5 6-4.5 6.5" fill="none" ${O}/><path d="M9 4h14v5c0 5-3 8.5-7 8.5S9 14 9 9z" ${F('gold')} ${O}/>
<path d="M14.5 17.4h3v5h-3z" ${F('gold')} ${O1}/><path d="M10 28.5l2-6h8l2 6z" ${F('gold')} ${O}/>${HL('M12 6v4.5c0 1.6.6 3 1.6 4')}`],
  bag: ['背包', `<path d="M12.5 8V6a3.5 3.5 0 0 1 7 0v2" fill="none" ${O}/><rect x="6.5" y="8" width="19" height="21" rx="4" ${F('leather')} ${O}/>
<path d="M6.5 12.5c0-2.2 1.6-4 3.6-4h11.8c2 0 3.6 1.8 3.6 4V17h-19z" ${F('bronze')} ${O}/><rect x="14" y="14.6" width="4" height="4.8" rx=".8" ${F('gold')} ${O1}/>
<rect x="10" y="21" width="12" height="5.5" rx="2" fill="none" stroke="#24160a" stroke-width="1"/>${HL('M9 11.5c.4-1 1-1.6 2-1.8')}`],
  // 牌型
  event: ['事件', `<polygon points="${star(16, 16, 14.5, 6, 8)}" ${F('flame')} ${O}/><polygon points="${star(16, 16, 7, 3, 8, -67.5)}" fill="#fff6c0" opacity=".85"/>`],
  enemy: ['敌人', `<path d="M7 11C4 9 3 5 4 2c2 3 5 4.5 7 5.5zM25 11c3-2 4-6 3-9-2 3-5 4.5-7 5.5z" ${F('bone')} ${O}/>
<path d="M8 13c0-4 3.5-7 8-7s8 3 8 7v4c0 2-1 3.5-2.5 4.5V27h-11v-5.5C9 20.5 8 19 8 17z" ${F('blood')} ${O}/>
<path d="M10.5 14l4 1.5-.5 2-3-.6zM21.5 14l-4 1.5.5 2 3-.6z" fill="#ffe14a" ${O1}/><path d="M12 22.5h8" ${O1}/><path d="M13 22.5l1 2.2 1-2.2M17 22.5l1 2.2 1-2.2" fill="#fff" ${O1}/>${HL('M10.5 10.2c1-1.6 2.6-2.6 4.6-2.9')}`],
  stranger: ['陌生人', `<path d="M16 3c-6 0-9.5 5-9.5 11 0 4-1.5 8-3 11.5C7 27.5 11.5 29 16 29s9-1.5 12.5-3.5c-1.5-3.5-3-7.5-3-11.5C25.5 8 22 3 16 3z" ${F('moss')} ${O}/>
<path d="M16 8c-3.6 0-6 3-6 7s2.6 7 6 7 6-3 6-7-2.4-7-6-7z" fill="#120a06" ${O1}/><circle cx="13.8" cy="15" r="1.1" fill="#ffd84a"/><circle cx="18.2" cy="15" r="1.1" fill="#ffd84a"/>${HL('M9 11c.6-2.4 2-4.2 4-5.2')}`],
  place: ['地点', `<path d="M16 7V1.5" ${O1}/><path d="M16.4 1.8l5 1.5-5 1.5z" ${F('blood')} ${O1}/><path d="M9 12V7h3v2.5h2.5V7h3v2.5H20V7h3v5z" ${F('stone')} ${O}/>
<path d="M10 29V12h12v17z" ${F('stone')} ${O}/><path d="M10 17h12M10 22.5h12M14 12v5M18 17v5.5" stroke="#6a645a" stroke-width=".7"/><path d="M13.5 29v-4.5a2.5 2.5 0 0 1 5 0V29z" ${F('wood')} ${O1}/><rect x="14.8" y="13.4" width="2.4" height="3.2" rx="1.2" fill="#1a1008"/>`],
  denizen: ['居民', `<path d="M16 3c-6 0-9.5 5-9.5 11 0 4-1.5 8-3 11.5C7 27.5 11.5 29 16 29s9-1.5 12.5-3.5c-1.5-3.5-3-7.5-3-11.5C25.5 8 22 3 16 3z" ${F('stone')} ${O}/><path d="M16 8c-3.6 0-6 3-6 7s2.6 7 6 7 6-3 6-7-2.4-7-6-7z" fill="#120a06" ${O1}/><circle cx="13.8" cy="15" r="1.1" fill="#8ae0ff"/><circle cx="18.2" cy="15" r="1.1" fill="#8ae0ff"/>`],
  // 阵营
  good: ['善良', `<polygon points="${star(16, 16, 15, 10.5, 16)}" ${F('gold')} ${O1}/><circle cx="16" cy="16" r="9" fill="#fffbe6" stroke="#a06a12" stroke-width="1.2"/><path d="M14.4 8.5h3.2v5.9h5.9v3.2h-5.9v5.9h-3.2v-5.9H8.5v-3.2h5.9z" ${F('gold')} ${O1}/>`],
  neutral: ['中立', `<rect x="15" y="5" width="2" height="21" ${F('steel')} ${O1}/>${DUO('M5 8.5h22', '#c8d0d8', 1.6)}<circle cx="16" cy="5" r="2" ${F('gold')} ${O1}/>
<path d="M6 9l-3 9M6 9l3 9M26 9l-3 9M26 9l3 9" stroke="#24160a" stroke-width=".9"/><path d="M2.3 18h7.4a3.7 3.7 0 0 1-7.4 0zM22.3 18h7.4a3.7 3.7 0 0 1-7.4 0z" ${F('gold')} ${O1}/>
<path d="M10 29c0-2.2 2.5-3.6 6-3.6s6 1.4 6 3.6z" ${F('gold')} ${O1}/>`],
  evil: ['邪恶', `<path d="M16 3.5c-6.5 0-11 4.3-11 10.2 0 3.4 1.5 5.8 3.8 7.2V25h3v2.5h8.4V25h3v-4.1c2.3-1.4 3.8-3.8 3.8-7.2C27 7.8 22.5 3.5 16 3.5z" ${F('bone')} ${O}/>
<path d="M9.5 14.5c0-2 1.6-3 3.4-3 1.6 0 2.4 1.3 2.1 3-.3 2-1.7 3.4-3.3 3.4-1.4 0-2.2-1.4-2.2-3.4zM22.5 14.5c0-2-1.6-3-3.4-3-1.6 0-2.4 1.3-2.1 3 .3 2 1.7 3.4 3.3 3.4 1.4 0 2.2-1.4 2.2-3.4z" fill="#1a0604"/>
<circle cx="12.4" cy="14.6" r="1.1" fill="#ff4a2a"/><circle cx="19.6" cy="14.6" r="1.1" fill="#ff4a2a"/><path d="M16 18.2l-1.4 2.6h2.8z" fill="#1a0604"/><path d="M12 25v2.5M14.7 25v2.5M17.3 25v2.5M20 25v2.5" stroke="#24160a" stroke-width=".9"/>${HL('M8.4 10c1-2.4 3-4 5.6-4.6')}`],
  // 行动
  dice: ['掷骰', `<path d="M16 3l11 5.5-11 5.5-11-5.5z" fill="#fffaf0" ${O}/><path d="M5 8.5V21l11 6V14z" fill="#e2d6bc" ${O}/><path d="M27 8.5V21l-11 6V14z" fill="#c8b898" ${O}/>
<ellipse cx="16" cy="8.5" rx="1.8" ry="1" fill="#a01a10"/>${pip(7.75, 13)}${pip(13.25, 22.2)}${pip(18.75, 22.2, 1.2, '#24160a')}${pip(21.5, 17.6, 1.2, '#24160a')}${pip(24.25, 13, 1.2, '#24160a')}`],
  move: ['移动', `${DUO('M1.5 12h4M1 16.5h4.5M2 21h3.5', '#e8dcc0', 1.2)}<path d="M9 3h9v14l7.5 3c2 .8 3.5 2.6 3.5 4.8V27H7.5v-6.5C8.5 19.5 9 18 9 16z" ${F('leather')} ${O}/>
<path d="M8 3h11v4H8z" ${F('bronze')} ${O1}/><path d="M7 26h22.5v2.6H7z" ${F('ebony')} ${O1}/><path d="M18 11h-3M18 14h-3" stroke="#e8c890" stroke-width="1"/>${HL('M11 9v8')}`],
  fight: ['战斗', sword(-42) + sword(42)],
  psychic: ['灵能战斗', `<polygon points="${star(16, 16, 15, 11, 12)}" ${F('arcane')} ${O1}/><path d="M3.5 16C7 10 11 7.5 16 7.5S25 10 28.5 16C25 22 21 24.5 16 24.5S7 22 3.5 16z" fill="#f4ecff" ${O}/>
<circle cx="16" cy="16" r="5.2" ${F('arcane')} ${O1}/><circle cx="16" cy="16" r="2.2" fill="#120420"/><circle cx="14.5" cy="14.5" r="1" fill="#fff"/>`],
  pray: ['祈祷', `<path d="M16 1.5v2.5M9.5 3.5l1.6 2M22.5 3.5l-1.6 2" stroke="#e8b830" stroke-width="1.6" stroke-linecap="round"/>
<path d="M16 5c-1.2 0-2 1-2.4 2.4L11 16c-.8 3-2.6 5.5-5 7.5l3.5 4.5c2-1.5 4.5-2.5 6.5-2.5s4.5 1 6.5 2.5l3.5-4.5c-2.4-2-4.2-4.5-5-7.5L18.4 7.4C18 6 17.2 5 16 5z" ${F('skin')} ${O}/>
<path d="M16 6v19" stroke="#24160a" stroke-width="1"/><path d="M5.5 22.5l5 6.5-2.6 2L2.5 25zM26.5 22.5l-5 6.5 2.6 2 5.4-6z" ${F('azure')} ${O1}/>`],
  cast: ['施法', `${DUO('M5.5 27.5L19 14', '#4a2c10', 2.4)}${DUO('M17.5 15.5L20 13', '#f0c440', 2.4)}<polygon points="${star(23, 9.5, 7, 2, 4)}" ${F('gold')} ${O1}/>
<polygon points="${star(28.5, 18, 2.8, .9, 4)}" fill="#fff" ${O1}/><polygon points="${star(15.5, 4.5, 2.6, .9, 4)}" fill="#e8c8ff" ${O1}/>`],
  evade: ['回避', DUO('M3 10h15a4 4 0 1 0-4-4', '#dfe8f0') + DUO('M3 16h21a4 4 0 1 1-4 4', '#dfe8f0') + DUO('M3 22h9a3 3 0 1 1-3 3', '#dfe8f0', 2)],
  reroll: ['重掷', `${DUO('M26.5 16A10.5 10.5 0 1 1 23 8.2', '#f0c440')}<path d="M19.5 4.5l8.5 1.2-3 7.6z" ${F('gold')} ${O1}/><rect x="11.5" y="11.5" width="9" height="9" rx="2" fill="#fffaf0" ${O1}/>${pip(14, 14, 1.1)}${pip(18, 18, 1.1)}`],
  take: ['拿取', `<rect x="10" y="7" width="4" height="12" rx="2" ${F('skin')} ${O1}/><rect x="14" y="4" width="4" height="14" rx="2" ${F('skin')} ${O1}/><rect x="18" y="5" width="4" height="13" rx="2" ${F('skin')} ${O1}/><rect x="22" y="8" width="3.8" height="11" rx="1.9" ${F('skin')} ${O1}/>
<rect x="4" y="15" width="4" height="10" rx="2" transform="rotate(-38 6 20)" ${F('skin')} ${O1}/><path d="M9.5 15h15.4v6.5c0 4.5-3 7.5-7 7.5h-2c-3.5 0-6.4-2.6-6.4-6z" ${F('skin')} ${O}/>`],
  buy: ['购买', `<path d="M11 9l-2-4 3.5 1.5L16 4l3.5 2.5L23 5l-2 4z" ${F('leather')} ${O1}/><path d="M11 9c-4 3-7 8-7 12.5C4 26 7.5 29 16 29s12-3 12-7.5C28 17 25 12 21 9z" ${F('leather')} ${O}/>
${DUO('M10.5 9.6h11', '#e0b040', 1.6)}<circle cx="16" cy="20" r="4.2" ${F('gold')} ${O1}/><circle cx="16" cy="20" r="2.4" fill="none" stroke="#a06a12" stroke-width=".8"/>`],
  sell: ['出售', `<circle cx="12" cy="18" r="8.5" ${F('gold')} ${O}/><circle cx="12" cy="18" r="5.6" fill="none" stroke="#a06a12" stroke-width="1"/>${DUO('M19 9h8.5M24 5l4 4-4 4', '#58c070', 2)}`],
  discard: ['弃掉', `<rect x="6" y="3.5" width="15" height="21" rx="2" transform="rotate(-12 13.5 14)" ${F('parch')} ${O}/>${DUO('M15 15L27 27M27 15L15 27', '#e04030', 2.6)}`],
  heal: ['治疗', `<rect x="12.5" y="1.8" width="7" height="3.4" rx="1" ${F('wood')} ${O1}/><path d="M13 5.2v6.8C8.5 13.5 6 17 6 21c0 5 4.5 8 10 8s10-3 10-8c0-4-2.5-7.5-7-9V5.2z" fill="#eef6f8" ${O}/>
<path d="M6.6 20h18.8c.3.4.6.9.6 1.5 0 4.5-4 6.6-10 6.6s-10-2.1-10-6.6c0-.6.2-1 .6-1.5z" ${F('blood')}/><path d="M14.7 17.5h2.6v2.6h2.6v2.6h-2.6v2.6h-2.6v-2.6h-2.6v-2.6h2.6z" fill="#fff"/>${HL('M9.5 17c.8-1.4 2-2.4 3.4-3')}`],
  yes: ['确定', DUO('M5 17l7 7L27 8', '#58c070', 3.4)],
  no: ['取消', DUO('M7 7l18 18M25 7L7 25', '#e04030', 3.4)],
  encounter: ['遭遇', `<path d="M6.5 29V12a9.5 9.5 0 0 1 19 0v17z" ${F('stone')} ${O}/><path d="M9.5 29V12.5a6.5 6.5 0 0 1 13 0V29z" ${F('wood')} ${O1}/>
<path d="M19.5 7v22h3V12.5c0-2.2-1.1-4.2-3-5.5z" fill="#ffe28a"/><path d="M12.5 8v21M16 6v23" stroke="#4e2c10" stroke-width=".8"/><circle cx="17.6" cy="19" r="1.4" fill="none" stroke="#f0c440" stroke-width="1.1"/>`],
  reward: ['奖励', `<path d="M5 13c0-4.5 3-7.5 7-7.5h8c4 0 7 3 7 7.5z" ${F('wood')} ${O}/><rect x="5" y="13" width="22" height="14" rx="1.5" ${F('wood')} ${O}/>
${DUO('M10 6v21M22 6v21', '#f0c440', 1.8)}<rect x="13.5" y="11" width="5" height="6" rx="1" ${F('gold')} ${O1}/><circle cx="16" cy="13.6" r=".9" fill="#24160a"/><polygon points="${star(26.5, 4, 2.6, .9, 4)}" fill="#fff6c0" ${O1}/>`],
  target: ['目标', `${DUO('M16 5.5a10.5 10.5 0 1 1 0 21a10.5 10.5 0 1 1 0-21z', '#e04030', 2)}${DUO('M16 1.5v7M16 23.5v7M1.5 16h7M23.5 16h7', '#e8dcc0', 1.4)}<circle cx="16" cy="16" r="2.6" ${F('gold')} ${O1}/>`],
  location: ['位置', `<path d="M16 30C11 23 6.5 17.5 6.5 12a9.5 9.5 0 0 1 19 0c0 5.5-4.5 11-9.5 18z" ${F('blood')} ${O}/><circle cx="16" cy="12" r="3.6" ${F('gold')} ${O1}/>${HL('M10 9.5c.8-2 2.3-3.4 4.2-4')}`],
  turn: ['回合', `${DUO('M8 3.5V29.5', '#9a6430', 1.6)}<path d="M9 4h17l-4 5.5 4 5.5H9z" ${F('blood')} ${O}/><circle cx="8" cy="3" r="1.9" ${F('gold')} ${O1}/>${HL('M11 6.5h9')}`],
  choice: ['选择', ['16,3', '28,16', '16,29', '4,16'].map((p) => { const [x, y] = p.split(',').map(Number); return `<path d="M${x} ${y - 5}l5 5-5 5-5-5z" ${F('gold')} ${O1}/>`; }).join('')],
  ai: ['AI', `<path d="M16 6.5V8.5" ${O1}/><circle cx="16" cy="4.5" r="2" ${F('gold')} ${O1}/><path d="M8 13a8 8 0 0 1 16 0v9c0 4-3.5 7-8 7s-8-3-8-7z" ${F('bronze')} ${O}/>
<rect x="10" y="13.5" width="12" height="5" rx="2.5" fill="#120a06"/><circle cx="13.2" cy="16" r="1.4" fill="#6ae0ff"/><circle cx="18.8" cy="16" r="1.4" fill="#6ae0ff"/><path d="M12 22.5h8M12 25h8" stroke="#24160a" stroke-width="1"/>`],
  misc: ['其他', `<path d="M16 3l11 13-11 13L5 16z" ${F('gold')} ${O}/><path d="M16 3v26M5 16h22" stroke="#a06a12" stroke-width=".8"/>${HL('M9 14.5L15 7.5')}`],
  // 版图上的人物与地标
  reaper: ['死神', `${DUO('M25 30V5', '#9a6430', 1.6)}<path d="M15 6c-5 0-8 4-8 9v15h16V15c0-5-3-9-8-9z" ${F('ebony')} ${O}/>
<path d="M15 10c-3 0-4.5 2.2-4.5 5 0 2 .8 3.5 2 4.3V21h5v-1.7c1.2-.8 2-2.3 2-4.3 0-2.8-1.5-5-4.5-5z" ${F('bone')} ${O1}/><circle cx="13.3" cy="15" r="1.1" fill="#1a0604"/><circle cx="16.7" cy="15" r="1.1" fill="#1a0604"/>
<path d="M25.5 4.5C21 2 13 2.5 8 6.5c5.5-1.5 11.5-1 16.5 1.5z" ${F('steel')} ${O1}/>`],
  werewolf: ['狼人', `<path d="M6 3l5 6h10l5-6 1.5 10c0 3-1.5 5-3.5 6.5L20 28h-8l-4-8.5C6 18 4.5 16 4.5 13z" ${F('fur')} ${O}/><path d="M7.4 6.4l2.6 3M24.6 6.4L22 9.4" stroke="#24160a" stroke-width="1"/>
<path d="M10 14l4 1.2-.4 1.6-3-.6zM22 14l-4 1.2.4 1.6 3-.6z" fill="#ffd84a" ${O1}/><path d="M13 19h6l-1 4h-4z" fill="#d8c8b0" ${O1}/><ellipse cx="16" cy="19.4" rx="2" ry="1.2" fill="#24160a"/>
<path d="M14 23.5l.8 2 .8-2M16.4 23.5l.8 2 .8-2" fill="#fff" ${O1}/>`],
  harbinger: ['先驱者', `<polygon points="${star(16, 16, 15.5, 7.5, 10)}" ${F('void')} ${O1}/><path d="M5 16c3.5-5 7-7 11-7s7.5 2 11 7c-3.5 5-7 7-11 7s-7.5-2-11-7z" fill="#f8ecd8" ${O}/>
<circle cx="16" cy="16" r="4.4" ${F('blood')} ${O1}/><ellipse cx="16" cy="16" rx="1" ry="3.4" fill="#0a0204"/>`],
  fire: ['火焰', `<path d="M16 30c-6 0-10-4-10-9.5 0-4.5 3-7.5 5-10.5.3 2.5 1.5 4 3 5C13.5 10 15.5 5.5 19 2c-.5 4.5 2 7 4 9.5s3 5 3 9.5C26 26 22 30 16 30z" ${F('flame')} ${O}/>
<path d="M16 28c-3 0-5-2-5-5 0-2.5 1.6-4 3-5.5 0 1.5.8 2.6 2 3 0-2.5 1-4.5 3-6 0 2.5 1 4 2 5.2s1.8 2.6 1.8 4.4C22.8 26 19.6 28 16 28z" fill="#fff2a0"/>`],
  toad: ['蟾蜍', `<path d="M5.5 26l-2.5 2.5M8.5 27.3l-1 3M26.5 26l2.5 2.5M23.5 27.3l1 3" stroke="#24160a" stroke-width="1.6" stroke-linecap="round"/><ellipse cx="16" cy="20" rx="11" ry="8" ${F('frog')} ${O}/>
<circle cx="10.5" cy="11.5" r="4" ${F('frog')} ${O}/><circle cx="21.5" cy="11.5" r="4" ${F('frog')} ${O}/><circle cx="10.5" cy="11" r="2" fill="#ffe14a" ${O1}/><circle cx="21.5" cy="11" r="2" fill="#ffe14a" ${O1}/>
<ellipse cx="10.5" cy="11" rx=".6" ry="1.4" fill="#24160a"/><ellipse cx="21.5" cy="11" rx=".6" ry="1.4" fill="#24160a"/><path d="M9 19c4 3 10 3 14 0" fill="none" ${O1}/><circle cx="20" cy="24" r="1" fill="#2e6a20"/><circle cx="11" cy="24.5" r=".8" fill="#2e6a20"/>`],
  dragon: ['龙', `<path d="M20 6L24 1.5 23.5 7zM23.5 7.5L29 4l-2.5 5.5z" ${F('bone')} ${O1}/>
<path d="M27.5 13.5C27 8 22.5 5 17.5 5.5L12 6.5 4 7.5l3 3-3.5 3 7 .5c1 2 3 3 5.5 3L13 26l6-5 2 6 2-7.5c3-1 4.6-3 4.5-6z" ${F('blood')} ${O}/>
<path d="M18.5 9.5l3 .5-1 1.4-2.2-.4z" fill="#ffe14a" ${O1}/><circle cx="6.6" cy="9.2" r=".7" fill="#24160a"/><path d="M6 13.6l.8 1.3.8-1.3M9 13.8l.8 1.3.8-1.3" fill="#fff" ${O1}/>${HL('M14 7.4c2-.6 4.2-.7 6 0')}`],
  key: ['钥匙', `<circle cx="9" cy="9" r="6" ${F('gold')} ${O}/><circle cx="9" cy="9" r="2.4" fill="#1a1008"/>${DUO('M13 13l15 15', '#f0c440', 2.6)}<path d="M21 21l3-3 2 2-3 3M24.5 24.5l2.5-2.5 1.8 1.8-2.5 2.5" ${F('gold')} ${O1}/>`],
  castle: ['城堡', `<path d="M16 5V1.5" ${O1}/><path d="M16.4 1.7l4 1.3-4 1.3z" ${F('blood')} ${O1}/><path d="M3.5 29V14h4.5v3h3v-6h3V5h4v6h3v6h3v-3h4.5v15z" ${F('stone')} ${O}/>
<path d="M13 29v-5a3 3 0 0 1 6 0v5z" fill="#1a1008"/><path d="M14.5 22v7M16 21v8M17.5 22v7M13 25.5h6" stroke="#e8b830" stroke-width=".7"/><rect x="5.5" y="18" width="2" height="3" fill="#1a1008"/><rect x="24.5" y="18" width="2" height="3" fill="#1a1008"/><rect x="15" y="12" width="2" height="3" rx="1" fill="#1a1008"/>`],
  mountain: ['高地', `<path d="M2 28L11 10l5 8 4-6 10 16z" ${F('stone')} ${O}/><path d="M11 10l-3.2 6.4 2.2-1 1.2 1.6 1.5-2.2 1.5 1.2zM20 12l-2.3 3.5 1.4-.4.9 1.3 1.1-1.5 1.3.7z" fill="#fff"/>
<path d="M21 4.5l2-1.5 2 1.5 2-1.5 2 1.5" fill="none" stroke="#24160a" stroke-width="1.1"/>`],
  tree: ['林地', `<path d="M14 30v-7l-3-3 1-1 3 2v-4h2v5l3-3 1 1-3 3.5V30z" ${F('wood')} ${O1}/>
<path d="M16 2c-4 0-6.5 2.8-6.8 5.8C6.5 8.5 4.5 11 4.5 14c0 3.6 3 6 6.5 6h10c3.5 0 6.5-2.4 6.5-6 0-3-2-5.5-4.7-6.2C22.5 4.8 20 2 16 2z" ${F('emerald')} ${O}/>${HL('M8 12c.6-1.6 1.8-2.6 3.4-3M13 5.4c1-.8 2.2-1.2 3.4-1.2')}`],
  bridge: ['过河', `<path d="M3 13h26M4.5 17v-4M10 17v-4M16 17v-4M22 17v-4M27.5 17v-4" stroke="#24160a" stroke-width="1.4" stroke-linecap="round"/>
<path d="M2 18c0-1 0-1 1-1h26c1 0 1 0 1 1v10h-5v-3a9 7 0 0 0-18 0v3H2z" ${F('stone')} ${O}/>${DUO('M8 30c2-1 4-1 6 0s4 1 6 0 3-1 4 0', '#6ab0e8', 1.2)}`],
  gate: ['威能之门', `<path d="M5 29V12a11 11 0 0 1 22 0v17h-5V13a6 6 0 0 0-12 0v16z" ${F('stone')} ${O}/><path d="M10 29V13a6 6 0 0 1 12 0v16z" ${F('arcane')}/>
<path d="M12 9v20M16 7v22M20 9v20M10 15h12M10 21h12" stroke="#24160a" stroke-width="1.2"/><path d="M14.5 1.2h3l-.5 3.6h-2z" ${F('gold')} ${O1}/>`],
  crown: ['王冠', `<path d="M4 24L3 9l7 6 6-9 6 9 7-6-1 15z" ${F('gold')} ${O}/><rect x="4" y="23" width="24" height="5" rx="1" ${F('gold')} ${O}/>
<circle cx="16" cy="25.5" r="1.6" fill="#d8382a" ${O1}/><circle cx="9.5" cy="25.5" r="1.2" fill="#3c84d4" ${O1}/><circle cx="22.5" cy="25.5" r="1.2" fill="#30a060" ${O1}/>
<circle cx="3" cy="9" r="1.7" ${F('gold')} ${O1}/><circle cx="16" cy="6" r="1.7" ${F('gold')} ${O1}/><circle cx="29" cy="9" r="1.7" ${F('gold')} ${O1}/>`],
  crown_coin: ['金冠币', `<circle cx="16.6" cy="17" r="13" fill="#5a3a08" opacity=".5"/><circle cx="16" cy="16" r="13" ${F('gold')} ${O}/><circle cx="16" cy="16" r="10" fill="none" stroke="#a06a12" stroke-width="1.1"/>
<path d="M9 20.5L8.4 11.5l3.8 3.3L16 9.5l3.8 5.3 3.8-3.3-.6 9z" fill="#fff4c0" stroke="#7a4a08" stroke-width="1.1" stroke-linejoin="round"/><path d="M9 20.5h14" stroke="#7a4a08" stroke-width="1.4"/>
<circle cx="16" cy="9.3" r="1.1" fill="#d8382a"/>${HL('M7.5 11c1.2-2.6 3.4-4.4 6-5', 1.4)}`],
  hex: ['妖咒', `<circle cx="16" cy="16" r="13" ${F('void')} ${O}/><polygon points="${star(16, 16.5, 11, 4.2, 5)}" fill="none" stroke="#e8c8ff" stroke-width="1.3" stroke-linejoin="round"/><circle cx="16" cy="16" r="10.6" fill="none" stroke="#e8c8ff" stroke-opacity=".5" stroke-width=".8"/>`],
  quest: ['任务', `<path d="M4 8h24v18H4z" ${F('parch')} ${O}/><path d="M4 8l12 9 12-9" fill="none" stroke="#24160a" stroke-width="1.2"/><circle cx="16" cy="19.5" r="4.4" ${F('blood')} ${O1}/><polygon points="${star(16, 19.5, 2.4, 1, 5)}" fill="#ffd0a0"/>`],
  web: ['蛛网', `${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = (i * Math.PI) / 4; return `<path d="M16 16L${(16 + Math.cos(a) * 14).toFixed(1)} ${(16 + Math.sin(a) * 14).toFixed(1)}" stroke="#e8e8f0" stroke-width="1"/>`; }).join('')}
${[4.5, 8.5, 12.5].map((r) => `<polygon points="${star(16, 16, r, r * 0.86, 4, 0)}" fill="none" stroke="#e8e8f0" stroke-width="1"/>`).join('')}<circle cx="22" cy="10" r="2.4" ${F('ebony')} ${O1}/><path d="M20 8l-2-2M24 8l2-2M20 12l-2 2M24 12l2 2" stroke="#24160a" stroke-width=".9"/>`],
  scale: ['龙鳞', `<path d="M16 2c6 4 10 9 10 15 0 6.5-4.5 11-10 13C10.5 28 6 23.5 6 17 6 11 10 6 16 2z" ${F('blood')} ${O}/><path d="M16 5v22M11 12c1.6 2 3.4 3 5 3s3.4-1 5-3M9.5 19c2 2 4.2 3 6.5 3s4.5-1 6.5-3" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1"/>`],
  book: ['手册', `<path d="M4 6c4-1.5 8-1.5 12 1v20c-4-2.5-8-2.5-12-1z" ${F('parch')} ${O}/><path d="M28 6c-4-1.5-8-1.5-12 1v20c4-2.5 8-2.5 12-1z" ${F('parch')} ${O}/><path d="M7 11c2.4-.6 4.6-.5 6.5.4M7 15c2.4-.6 4.6-.5 6.5.4M19 11.4c1.9-.9 4.1-1 6.5-.4" stroke="#b08848" stroke-width=".9"/>`],
  // ---- 新功能（每日任务、排行、悔棋、重连、战绩、复盘） ----
  daily: ['每日任务', `<path d="M6 5h17c2 0 3 1 3 3v18H9c-2 0-3-1-3-3z" ${F('parch')} ${O}/><path d="M10 11h11M10 15h8" stroke="#8a6a3a" stroke-width="1.3"/>${DUO('M11 20l3 3 6-7', '#58c070', 2.2)}<circle cx="23" cy="24" r="4" ${F('blood')} ${O1}/>`],
  daily_easy: ['简单任务', `<polygon points="${star(16, 16.5, 11, 4.6, 5)}" ${F('bronze')} ${O}/>`],
  daily_mid: ['中等任务', `<polygon points="${star(10, 17, 8, 3.4, 5)}" ${F('steel')} ${O}/><polygon points="${star(22, 17, 8, 3.4, 5)}" ${F('steel')} ${O}/>`],
  daily_hard: ['困难任务', `<polygon points="${star(7, 19, 6, 2.6, 5)}" ${F('gold')} ${O1}/><polygon points="${star(25, 19, 6, 2.6, 5)}" ${F('gold')} ${O1}/><polygon points="${star(16, 13, 8, 3.4, 5)}" ${F('gold')} ${O}/>`],
  podium: ['排行', `<path d="M11 12h10v16H11z" ${F('gold')} ${O}/><path d="M3 18h8v10H3z" ${F('steel')} ${O}/><path d="M21 21h8v7h-8z" ${F('bronze')} ${O}/><polygon points="${star(16, 6.5, 4.5, 2, 5)}" ${F('gold')} ${O1}/>`],
  laurel: ['桂冠', `<path d="M16 28C7 26 4 18 6 9M16 28c9-2 12-10 10-19" fill="none" stroke="#7a5a10" stroke-width="2.4"/>${[0, 1, 2, 3].map((k) => `<ellipse cx="${7 + k * 0.6}" cy="${11 + k * 4.2}" rx="3" ry="1.6" transform="rotate(-40 ${7 + k * 0.6} ${11 + k * 4.2})" ${F('gold')} ${O1}/><ellipse cx="${25 - k * 0.6}" cy="${11 + k * 4.2}" rx="3" ry="1.6" transform="rotate(40 ${25 - k * 0.6} ${11 + k * 4.2})" ${F('gold')} ${O1}/>`).join('')}`],
  undo: ['悔一步', `${DUO('M10 10h10a7 7 0 0 1 0 14h-8', '#f0c440', 2.8)}<path d="M4 10l7-6v12z" ${F('gold')} ${O}/>`],
  reconnect: ['重连', `<rect x="3" y="11" width="14" height="10" rx="5" fill="none" stroke="#24160a" stroke-width="4.6"/><rect x="3" y="11" width="14" height="10" rx="5" fill="none" stroke="#f0c440" stroke-width="2.6"/><rect x="15" y="11" width="14" height="10" rx="5" fill="none" stroke="#24160a" stroke-width="4.6"/><rect x="15" y="11" width="14" height="10" rx="5" fill="none" stroke="#f0c440" stroke-width="2.6"/>`],
  offline: ['断线', `<path d="M13 11H9a5 5 0 0 0 0 10h4M19 11h4a5 5 0 0 1 0 10h-4" fill="none" stroke="#24160a" stroke-width="4.6" stroke-linecap="round"/><path d="M13 11H9a5 5 0 0 0 0 10h4M19 11h4a5 5 0 0 1 0 10h-4" fill="none" stroke="#b4bcc6" stroke-width="2.6" stroke-linecap="round"/>${DUO('M16 6v4M16 22v4', '#e04030', 1.8)}`],
  hourglass: ['等待', `<path d="M8 4h16M8 28h16" stroke="#24160a" stroke-width="3" stroke-linecap="round"/><path d="M10 5h12c0 6-4 8-6 11 2 3 6 5 6 11H10c0-6 4-8 6-11-2-3-6-5-6-11z" ${F('parch')} ${O}/><path d="M12.5 26h7c-.5-3-2-4-3.5-5.5-1.5 1.5-3 2.5-3.5 5.5z" ${F('blood')}/>`],
  chronicle: ['战绩', `<path d="M7 4h16c1.5 0 2.5 1 2.5 2.5V28H9.5C8 28 7 27 7 25.5z" ${F('leather')} ${O}/><path d="M10 4v24" stroke="#24160a" stroke-width="1.2"/><rect x="14" y="10" width="8" height="5" rx="1" ${F('gold')} ${O1}/>`],
  replay: ['复盘', `<path d="M9 27h14l-2-4H11z" ${F('bronze')} ${O}/><circle cx="16" cy="13" r="10" ${F('azure')} ${O}/>${HL('M10 10c1-3 3.5-4.6 6-5', 1.6)}<path d="M13 13a3 3 0 1 0 3-3" fill="none" stroke="#e8f4ff" stroke-width="1.4"/>`],
};

// ---------------- 实物标记（64×64，更细的质感）：骰子面、命运标记、龙鳞、火焰、蛛网 ----------------
const TG = `<radialGradient id="g-hi" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></radialGradient>
<radialGradient id="g-pip" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#e0402a"/><stop offset=".7" stop-color="#7a0e06"/><stop offset="1" stop-color="#3a0402"/></radialGradient>
<radialGradient id="g-pipk" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#5a4a3a"/><stop offset=".7" stop-color="#1a1008"/><stop offset="1" stop-color="#000"/></radialGradient>`;
const DIE_PIPS: Record<number, [number, number][]> = {
  1: [[32, 32]], 2: [[20, 20], [44, 44]], 3: [[19, 19], [32, 32], [45, 45]], 4: [[20, 20], [44, 20], [20, 44], [44, 44]],
  5: [[19, 19], [45, 19], [32, 32], [19, 45], [45, 45]], 6: [[20, 17], [44, 17], [20, 32], [44, 32], [20, 47], [44, 47]],
};
const dieFace = (n: number) => `<rect x="3" y="4" width="58" height="58" rx="13" fill="#5a4a30" opacity=".55"/><rect x="2" y="2" width="58" height="58" rx="13" ${F('ivory')} stroke="#4a3a20" stroke-width="2"/>
<rect x="6" y="6" width="50" height="50" rx="10" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.5"/><rect x="2" y="2" width="58" height="58" rx="13" fill="url(#g-hi)"/>
${DIE_PIPS[n].map(([x, y]) => `<circle cx="${x - 1}" cy="${y - 1}" r="${n === 1 ? 7.5 : 5.4}" fill="url(#${n === 1 ? 'g-pip' : 'g-pipk'})"/><circle cx="${x - 2.4}" cy="${y - 2.6}" r="${n === 1 ? 2 : 1.4}" fill="#fff" opacity=".35"/>`).join('')}`;
const disc = (pal: string, rim: string, inner: string) => `<circle cx="33" cy="34" r="28" fill="#000" opacity=".4"/><circle cx="32" cy="32" r="28" ${F(rim)} stroke="#24160a" stroke-width="2"/>
<circle cx="32" cy="32" r="22" ${F(pal)} stroke="#24160a" stroke-width="1.5"/>${inner}<circle cx="32" cy="32" r="28" fill="url(#g-hi)"/>`;
const scaleTok = (pal: string) => `<path d="M33 6c11 7 19 16 19 28 0 12-8 21-19 24C22 55 14 46 14 34 14 22 22 13 33 6z" fill="#000" opacity=".4"/>
<path d="M32 4c11 7 19 16 19 28 0 12-8 21-19 24C21 53 13 44 13 32 13 20 21 11 32 4z" ${F(pal)} stroke="#24160a" stroke-width="2"/>
<path d="M32 9v42M22 24c3 4 6.5 6 10 6s7-2 10-6M19 36c4 4 8.5 6 13 6s9-2 13-6" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.6"/><path d="M32 4c11 7 19 16 19 28 0 12-8 21-19 24C21 53 13 44 13 32 13 20 21 11 32 4z" fill="url(#g-hi)"/>`;
const TOKEN_DEFS: Record<string, [string, string]> = {
  ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`die${n}`, [`骰子 ${n} 点`, dieFace(n)]])),
  fate_token: ['命运标记', disc('arcane', 'gold', `<polygon points="${star(32, 33, 15, 6.5, 5)}" ${F('gold')} stroke="#24160a" stroke-width="1.5"/>`)],
  fate_light_token: ['光明命运标记', disc('parch', 'gold', `<polygon points="${star(32, 32, 17, 11, 12)}" ${F('gold')} stroke="#24160a" stroke-width="1.2"/><circle cx="32" cy="32" r="8" fill="#fffbe0" stroke="#a06a12" stroke-width="1.2"/>`)],
  fate_dark_token: ['黑暗命运标记', disc('ebony', 'steel', `<path d="M36 15A17 17 0 1 0 47 40A13 13 0 0 1 36 15Z" ${F('moon')} stroke="#24160a" stroke-width="1.5"/>`)],
  scale_varthrax: ['瓦斯拉克斯龙鳞', scaleTok('blood')],
  scale_cadorus: ['卡多鲁斯龙鳞', scaleTok('gold')],
  scale_grilipus: ['格里利普斯龙鳞', scaleTok('emerald')],
  fire_token: ['火焰标记', disc('ebony', 'bronze', `<g transform="translate(14 13) scale(1.15)">${ICON_DEFS.fire[1]}</g>`)],
  web_token: ['蛛网标记', disc('stone', 'ebony', `<g transform="translate(13 13) scale(1.2)">${ICON_DEFS.web[1].replace(/#e8e8f0/g, '#fafaff')}</g>`)],
};

export type IconName = keyof typeof ICON_DEFS;
export const ICON_NAMES = Object.keys(ICON_DEFS);
export const TOKEN_NAMES = Object.keys(TOKEN_DEFS);
export const iconLabel = (name: string) => ICON_DEFS[name]?.[0] ?? TOKEN_DEFS[name]?.[0] ?? name;

/** 拼成独立 SVG 文档：自动带上用到的渐变（g-<色板>、g-hi / g-pip） */
export function composeSvg(body: string, w: number, h = w, defs = '') {
  const used = [...new Set([...body.matchAll(/url\(#g-([a-z]+)\)/g)].map((m) => m[1]))].filter((k) => PAL[k]);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><defs>${used.map(grad).join('')}${/url\(#g-(hi|pip)/.test(body) ? TG : ''}${defs}</defs>${body}</svg>`;
}
const svgDoc = (body: string, size: number) => composeSvg(body, size);
/** 图标的 SVG 内容（32×32 坐标），给卡背徽记之类拼进更大的画面 */
export const iconBody = (name: string) => ICON_DEFS[name]?.[1] ?? ICON_DEFS.misc[1];
export const svgUri = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;
/** 独立的 SVG 文本（也用来导出成 png 给 Codex 当参考） */
export function iconSvg(name: string): string | null {
  if (ICON_DEFS[name]) return svgDoc(ICON_DEFS[name][1], 32);
  if (TOKEN_DEFS[name]) return svgDoc(TOKEN_DEFS[name][1], 64);
  return null;
}
const kindOf = (name: string): UiKind => (TOKEN_DEFS[name] ? 'tokens' : 'icons');
const cache = new Map<string, string>();
/** 图标地址：有 Codex 位图用位图，否则用手绘 SVG 的 data URI */
export function iconUrl(name: string): string {
  let u = cache.get(name);
  if (u) return u;
  const k = kindOf(name);
  if (hasUi(k, name)) u = uiArt(k, name);
  else u = `data:image/svg+xml,${encodeURIComponent(iconSvg(name) ?? iconSvg('misc')!)}`;
  cache.set(name, u);
  return u;
}

// CSS 变量：var(--tli-<name>)，给只能用 CSS 替换的地方（卡面占位、水印等）
if (typeof document !== 'undefined' && !document.getElementById('tl-icon-vars')) {
  const st = document.createElement('style');
  st.id = 'tl-icon-vars';
  st.textContent = `:root{${[...ICON_NAMES, ...TOKEN_NAMES].map((n) => `--tli-${n}:url("${iconUrl(n)}")`).join(';')}}`;
  document.head.appendChild(st);
}

/** HTML 里的图标，默认 1.15em 见方，跟随字号 */
export function Icon({ name, size, title, class: cls }: { name: string; size?: number | string; title?: string; class?: string }) {
  const s = typeof size === 'number' ? `${size}px` : size;
  return <i class={`tl-ic tli-${name}${cls ? ' ' + cls : ''}`} role="img" aria-label={title ?? iconLabel(name)} title={title}
    style={{ backgroundImage: `url("${iconUrl(name)}")`, ...(s ? { width: s, height: s } : {}) }} />;
}

/** 版图 SVG 里的图标：以 (x, y) 为中心 */
export function SvgIcon({ name, x = 0, y = 0, size = 48, cls }: { name: string; x?: number; y?: number; size?: number; cls?: string }) {
  return <image class={cls} href={iconUrl(name)} x={x - size / 2} y={y - size / 2} width={size} height={size} />;
}

/** 骰子面（1–6），实物质感 */
export function DieFace({ n, size }: { n: number; size?: number | string }) {
  return n >= 1 && n <= 6 ? <Icon name={`die${n}`} size={size} class="tl-die" title={`${n} 点`} /> : null;
}

// ---------------- 概念 → 图标名 ----------------
/** 牌型 */
export const TYPE_ICON_NAME: Record<string, string> = { event: 'event', enemy: 'enemy', stranger: 'stranger', object: 'object', magic: 'magic', follower: 'follower', place: 'place', spell: 'spell', denizen: 'denizen', character: 'crown' };
/** 阵营 */
export const ALIGN_ICON: Record<string, string> = { good: 'good', neutral: 'neutral', evil: 'evil' };

/** 按选项文字猜图标（行动托盘） */
export function optIconName(label: string, isSpace: boolean, tag: string): string {
  if (isSpace) return 'location';
  const t = label;
  if (/重掷/.test(t)) return 'reroll';
  if (/灵能/.test(t)) return 'psychic';
  if (/掷骰/.test(t)) return 'dice';
  if (/移动/.test(t)) return 'move';
  if (/施放|法术/.test(t)) return 'cast';
  if (/攻击|战斗|开打|迎战/.test(t)) return 'fight';
  if (/回避|躲开|逃/.test(t)) return 'evade';
  if (/拿|捡|收下|获得/.test(t)) return 'take';
  if (/买|购/.test(t)) return 'buy';
  if (/卖|出售/.test(t)) return 'sell';
  if (/丢|弃/.test(t)) return 'discard';
  if (/祈祷|祷/.test(t)) return 'pray';
  if (/治疗|疗伤/.test(t)) return 'heal';
  if (/接受|确定|是|好/.test(t) && t.length <= 6) return 'yes';
  if (/不|算了|跳过|放弃|够了|否|结束/.test(t)) return 'no';
  if (/遭遇|拜访/.test(t)) return 'encounter';
  if (/命运/.test(t)) return 'fate';
  if (/金币/.test(t)) return 'gold';
  if (/生命/.test(t)) return 'life';
  if (/力量/.test(t)) return 'str';
  if (/技巧/.test(t)) return 'craft';
  if (tag === 'reward') return 'reward';
  return 'misc';
}
/** 决策类型（托盘提示牌） */
export const TAG_ICON_NAME: Record<string, string> = { turnMenu: 'turn', move: 'move', fight: 'fight', pvp: 'fight', reroll: 'reroll', take: 'take', drop: 'bag', buy: 'buy', encounter: 'encounter', reward: 'reward', target: 'target', spell: 'cast', yesno: 'choice', choice: 'choice' };
