// 把第二、三批替换立绘（src/shared/portrait-variants.ts）写进 prompts.json：照第一批变体的写法，参考图是原卡面。
// 已有的条目不动（幂等）。用法：npx tsx scripts/artgen/portrait-variants.ts，然后 codex-gen.ts --ids <角色>_<变体>,...
import { readFileSync, writeFileSync } from 'node:fs';
import { CHARACTER } from '../../src/data';
import { IDENTITY, VARIANTS2, VARIANTS3 } from '../../src/shared/portrait-variants';

const FILE = 'scripts/artgen/prompts.json';
const HEAD = 'Classic 1990s high fantasy board game card illustration, hand-painted oil and gouache on illustration board, in the style of Games Workshop era fantasy art.';
const TAIL = 'Rich warm earthy palette, dramatic lighting, visible brushstrokes, painterly, no text, no border, no watermark.';
const THEME: Record<string, string> = { night: 'night battle', gold: 'golden', scarred: 'scarred', frost: 'snowfield', royal: 'royal court', ember: 'ember', storm: 'storm', verdant: 'verdant', shadow: 'shadow', autumn: 'autumn hunt', arcane: 'arcane', tide: 'stormy sea', sand: 'sand sea' };
const REF_NOTE = "Attached image {1} is the original card illustration of this same character. Keep the character's identity exactly as in that image: same face, gender, age, race, build, skin tone, hair colour and hairstyle, beard and signature weapon. Paint the new scene, outfit changes and lighting described in the prompt; do not copy the reference's composition or background, and never reproduce any text.";

const d = JSON.parse(readFileSync(FILE, 'utf8')) as { items: { kind: string; id: string }[] };
const have = new Set(d.items.filter((x) => x.kind === 'characters').map((x) => x.id));
let n = 0;
for (const [c, v, , , scene] of [...VARIANTS2, ...VARIANTS3]) {
  const id = `${c}_${v}`;
  if (have.has(id)) continue;
  if (!IDENTITY[c] || !CHARACTER[c]) throw new Error(`缺角色：${c}`);
  d.items.push({
    kind: 'characters', id,
    prompt: `${HEAD} Alternate "${THEME[v]}" version of the ${CHARACTER[c].en} character: the same ${scene} Identity that must match the reference card: ${IDENTITY[c]}. ${TAIL}`,
    w: 768, h: 1024, ref: `art-src/characters/${c}.trim.png`, refNote: REF_NOTE,
  } as never);
  n++;
}
writeFileSync(FILE, JSON.stringify(d, null, 2) + '\n');
console.log(`新增 ${n} 条`);
