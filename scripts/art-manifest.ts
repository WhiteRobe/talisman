// 列出已经生成的插画，前端据此决定显示插画还是占位图（public/art 不进 git）。
import { existsSync, readdirSync, writeFileSync } from 'node:fs';

const list = (kind: string) => (existsSync(`public/art/${kind}`) ? readdirSync(`public/art/${kind}`).filter((f) => f.endsWith('.webp') && !f.endsWith('.t.webp')).map((f) => f.slice(0, -5)).sort() : []);
const out = `// 由 scripts/art-manifest.ts 生成，勿手改\nexport const ART_CARDS = new Set<string>(${JSON.stringify(list('cards'))});\nexport const ART_CHARS = new Set<string>(${JSON.stringify(list('characters'))});\n`;
writeFileSync('src/client/art-manifest.ts', out);
console.log(`插画清单：卡牌 ${list('cards').length}，角色 ${list('characters').length}`);
