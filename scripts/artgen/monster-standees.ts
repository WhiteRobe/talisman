// 敌人立牌（monsters/<卡牌插画 id>）：战斗动画里和圆形头像一起登场。参考图是这张敌人牌的插画，同一插画的牌共用一个立牌。
// 写进 ui-assets.json（幂等）。用法：npx tsx scripts/artgen/monster-standees.ts，然后
//   codex-gen.ts --manifest scripts/artgen/ui-assets.json --only monsters
import { readFileSync, writeFileSync } from 'node:fs';
import { CARDS } from '../../src/data';
import { artId } from '../../src/client/art';

const FILE = 'scripts/artgen/ui-assets.json';
const PROMPTS = 'scripts/artgen/prompts.json';
type Item = { kind: string; id: string; prompt: string };
const d = JSON.parse(readFileSync(FILE, 'utf8')) as { kinds: Record<string, unknown>; items: Item[] };
const prompts = JSON.parse(readFileSync(PROMPTS, 'utf8')) as { items: { kind: string; id: string; prompt: string }[] };
const cardPrompt = new Map(prompts.items.filter((x) => x.kind === 'cards').map((x) => [x.id, x.prompt]));
const have = new Set(d.items.map((x) => `${x.kind}/${x.id}`));

d.kinds.monsters = {
  aspect: '3:4', width: 320, thumb: 0, alpha: true, fit: 'standee', quality: 82,
  ref: ['art-src/cards/{id}.trim.png', 'art-src/cards/{id}.png', 'art-src/cards/{id}.jpg', 'public/art/cards/{id}.webp'],
  refNote: 'Attached image {1} is this creature\'s card illustration. Paint the SAME creature as in that image: same species, anatomy, colours, markings, armour, clothing and weapons. If the card shows several creatures, paint the single most prominent one. Only change the pose to a full-body standing or prowling pose and replace the background with flat pure white; keep the painterly style; do not copy its background, scenery or any text.',
  batch: 3,
  style: 'Full-body monster figure for a cardboard standee token of the fantasy board game Talisman, hand-painted oil and gouache in classic 1990s Games Workshop fantasy art style, dramatic lighting, visible brushstrokes. The entire creature is visible from head to feet (or tail), in a menacing ready-to-fight three-quarter pose, centred and filling most of the height, feet near the bottom edge. Isolated on a perfectly flat pure white (#FFFFFF) background: no scenery, no ground, no shadow, no frame. Ignore any setting described below and paint only the creature and what it holds. Creature:',
};

let n = 0;
for (const c of CARDS.filter((x) => x.type === 'enemy')) {
  const id = artId(c.id);
  if (have.has(`monsters/${id}`)) continue;
  have.add(`monsters/${id}`);
  // 卡面插画提示词里的主体描述（去掉画风套话），没有时用英文名
  const desc = (cardPrompt.get(id) ?? '').replace(/^Classic 1990s[^.]*\.\s*/, '').replace(/\s*Rich warm earthy palette.*$/, '').trim();
  d.items.push({ kind: 'monsters', id, prompt: `${c.en}. ${desc || `a fantasy ${c.en.toLowerCase()} enemy`}` });
  n++;
}
writeFileSync(FILE, JSON.stringify(d, null, 1) + '\n');
console.log(`新增 ${n} 条`);
