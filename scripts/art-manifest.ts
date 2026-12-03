// 列出已经生成的插画，前端据此决定显示插画还是占位图（public/art 不进 git）。
// ART_UI：界面素材（public/art/ui/<kind>/<id>.webp，清单见 scripts/artgen/ui-assets.json），键是 "<kind>/<id>"；
// 没有位图的条目前端用手绘 SVG 顶上（src/client/icons.tsx、game/CardBack.tsx、game/Standee.tsx）。
// ART_BOARD：版图重绘素材（public/art/board-redraw/<版图>/<id>.webp，清单见 scripts/artgen/board-assets.json），键是 "<版图>/<id>"；
// 某块版图一张风景都没画好时退回经典底图（src/client/game/board-art.ts）。
import { existsSync, readdirSync, writeFileSync } from 'node:fs';

const webps = (dir: string) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.webp') && !f.endsWith('.t.webp')).map((f) => f.slice(0, -5)).sort() : []);
const list = (kind: string) => webps(`public/art/${kind}`);
const ui = existsSync('public/art/ui')
  ? readdirSync('public/art/ui', { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap((d) => webps(`public/art/ui/${d.name}`).map((id) => `${d.name}/${id}`)).sort()
  : [];
const sub = (root: string) => (existsSync(root)
  ? readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap((d) => webps(`${root}/${d.name}`).map((id) => `${d.name}/${id}`)).sort()
  : []);
const board = sub('public/art/board-redraw');
const out = `// 由 scripts/art-manifest.ts 生成，勿手改\nexport const ART_CARDS = new Set<string>(${JSON.stringify(list('cards'))});\nexport const ART_CHARS = new Set<string>(${JSON.stringify(list('characters'))});\nexport const ART_UI = new Set<string>(${JSON.stringify(ui)});\nexport const ART_BOARD = new Set<string>(${JSON.stringify(board)});\n`;
writeFileSync('src/client/art-manifest.ts', out);
console.log(`插画清单：卡牌 ${list('cards').length}，角色 ${list('characters').length}，界面素材 ${ui.length}，版图重绘 ${board.length}`);
