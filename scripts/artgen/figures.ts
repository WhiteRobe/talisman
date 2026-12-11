// 形象插画（figures/<id>）：不是冒险牌的对手（哨兵、坑魔、结局 Boss……）和格子上坐镇的人物（商人、刑讯者……）。
// 引擎里 Foe.art / Decision.npc 写的就是这些 id（见 src/client/ui-art.ts 的 figureArt）；对手另外画一张战斗立牌（monsters/<id>，以这张形象插画为参考）。
// 写进 ui-assets.json（幂等）。用法：npx tsx scripts/artgen/figures.ts，然后
//   codex-gen.ts --manifest scripts/artgen/ui-assets.json --only figures --jobs 1 --batch 1
//   codex-gen.ts --manifest scripts/artgen/ui-assets.json --only monsters --jobs 1 --batch 1
import { readFileSync, writeFileSync } from 'node:fs';

const FILE = 'scripts/artgen/ui-assets.json';
type Item = { kind: string; id: string; prompt: string; ref?: string };
const d = JSON.parse(readFileSync(FILE, 'utf8')) as { kinds: Record<string, Record<string, unknown>>; items: Item[] };
const have = new Set(d.items.map((x) => `${x.kind}/${x.id}`));
let n = 0;
const add = (kind: string, id: string, prompt: string, ref?: string) => {
  if (have.has(`${kind}/${id}`)) return;
  have.add(`${kind}/${id}`);
  d.items.push({ kind, id, prompt, ...(ref ? { ref } : {}) });
  n++;
};

d.kinds.figures = {
  aspect: '3:4', width: 480, thumb: 200, alpha: false, fit: 'card', quality: 76,
  refNote: 'Attached image {1} shows this same character in another scene. Paint the SAME character: same face, species, body, colours, costume, armour and weapons. Use the new composition described here; do not copy its background or any text.',
  style: 'Classic 1990s high fantasy board game card illustration, hand-painted oil and gouache on illustration board, in the style of Games Workshop era fantasy art. A character portrait for the board game Talisman: the figure is clearly the subject, seen from about the knees or waist up, face well lit and readable even as a small round thumbnail, head in the upper third. Rich warm earthy palette, dramatic lighting, visible brushstrokes, painterly, no text, no border, no watermark. Subject:',
};
// 对手的战斗立牌：参考图先找这张形象插画（monsters 类原本只从敌人牌插画找）
const mon = d.kinds.monsters as { ref: string[] };
if (!mon.ref.includes('public/art/ui/figures/{id}.webp')) mon.ref.push('public/art/ui/figures/{id}.webp');

const FINALE = (id: string) => `public/art/ui/finales/end_${id}.webp`;

// ---------- 对手（形象 + 战斗立牌） ----------
const FOES: [string, string, string?][] = [
  ['sentinel', 'The Sentinel: a towering ancient armoured guardian standing watch at a stone bridge over a storm-swept river, great halberd and tower shield, visor glowing faintly, weathered bronze and steel plate, implacable.'],
  ['spirit', 'A restless spirit of the crags: a pale translucent ghostly figure with streaming hair and hollow glowing eyes, wisps of mist for a lower body, reaching out with long fingers among windswept rocks.'],
  ['royal_guard', 'A royal bodyguard of a noble envoy: a stern veteran soldier in polished half-plate with a royal tabard, plumed helm, drawn longsword, protective stance.'],
  ['carrion_eater', 'A carrion eater of the cataclysm crags: a gaunt hunched ghoulish scavenger creature with grey mottled skin, long clawed hands and a vulture-like hooded cloak of feathers, eyes glowing with hunger.'],
  ['blightwood_zealot', 'A Blightwood zealot: a wild-eyed fanatic cultist from a cursed forest, robes overgrown with black thorns and fungus, a crude sickle and a bone fetish, crown of twisted twigs.'],
  ['snow_beast', 'A snow beast lurking in a frozen pit: a huge shaggy white-furred ape-like monster with icy blue eyes, frost on its claws, roaring.'],
  ['rat_queen', 'The Rat Queen of the deep realms: a monstrous bloated rat-woman ruler on a throne of junk and stolen treasure, crude crown, swarms of rats around her, cunning red eyes.'],
  ['wraith_lord', 'The Wraith Lord of the deep realms: a towering spectral king in ancient black armour and tattered royal robes, a crown of cold blue fire, a ghostly greatsword, empty dark face with glowing eyes.'],
  ['lord_of_darkness', 'The Lord of Darkness of the dungeon: a terrifying dark sorcerer-king in black spiked armour and a horned crown on a throne in a treasure chamber, crackling with purple dark magic.'],
  ['dungeon_guard', 'A dungeon guard: a brutish jailor-soldier in battered chainmail and an iron helm, a heavy cudgel and a ring of keys, torchlit stone corridor.'],
  ['eagle_king', 'The Eagle King: a gigantic majestic golden eagle with a crown of feathers, wings spread wide on a mountain eyrie, fierce intelligent eyes.', FINALE('eagle_king')],
  ['ice_queen', 'The Ice Queen: a beautiful cold sorceress queen in a gown of frost and a crown of ice crystals, pale blue skin, a staff of ice, snowflakes swirling.', FINALE('ice_queen')],
  ['demon_lord', 'The Demon Lord: an immense horned demon prince with burning eyes, bat wings and molten cracks in his dark skin, wreathed in hellfire.', FINALE('demon_lord')],
  ['blood_moon_werewolf', 'The Blood Moon Werewolf: a gigantic savage werewolf alpha howling under a huge blood-red full moon, matted black fur, glowing red eyes, blood-stained claws.', FINALE('blood_moon_werewolf')],
  ['dragon_hatchling', 'A newly hatched dragon in a dragon hatchery: a small fierce dragon whelp crawling out of a cracked glowing egg, wet scales, spread little wings, hissing.'],
  ['mutant_beast', 'A mutant from the mutants den: a twisted grotesque mutated humanoid with mismatched limbs, extra eyes and chitin growths, bathed in sickly green light.'],
];
for (const [id, p, ref] of FOES) {
  add('figures', id, p, ref);
  add('monsters', id, p.replace(/,? (on|in|at|among|under) [^,.]*(?=[,.])/g, '').trim());
}

// ---------- 格子上的人物（只要形象） ----------
const NPCS: [string, string][] = [
  ['soothsayer', 'A city soothsayer: an old fortune teller woman with a headscarf and jangling coins, peering into a glowing crystal ball in a candlelit tent.'],
  ['armourer', 'A city armourer: a burly bearded smith-merchant in a leather apron standing proudly among racks of swords, shields and suits of armour.'],
  ['emporium_merchant', 'A magic emporium merchant: a sly elegant wizard-shopkeeper with spectacles and a long embroidered coat, showing a glowing enchanted amulet, shelves of magical curios behind.'],
  ['stable_master', 'A city stable master: a weathered friendly horse trader in riding boots and a wide hat, holding the reins of a fine saddled horse.'],
  ['menagerie_keeper', 'A menagerie keeper: an eccentric animal trainer in a colourful coat with a whip and a key ring, a caged exotic beast and a parrot on the shoulder.'],
  ['apothecary', 'A city apothecary: a thin bespectacled herbalist with a mortar and pestle, shelves of coloured potion bottles and hanging dried herbs.'],
  ['guildmaster', 'The guildmaster of the rogues guild: a charming dangerous rogue in a dark hooded coat, a dagger and a purse of coins, smirking in a shadowy back room.'],
  ['academy_tutor', 'An academy tutor: a stern scholarly master in academic robes and a square cap, holding a big tome and a pointer, scrolls and a globe behind.'],
  ['castle_physician', 'The royal physician of the castle: a kindly grey-bearded court healer in rich robes with a satchel of remedies, in a castle hall with banners.'],
  ['torturer', 'A dungeon torturer: a hulking hooded executioner in a leather apron, holding pincers, a brazier of hot irons in a dark torture chamber.'],
  ['prisoner', 'A ragged prisoner in a dungeon cell: a gaunt chained captive with a long beard looking up hopefully through iron bars.'],
  ['faerie', 'Woodland faeries: a mischievous little winged faerie with gossamer wings and a flower crown, glowing among toadstools in a moonlit faerie ring.'],
  ['ranger', 'A forest ranger guide: a lean hooded woodsman in green and brown leathers with a longbow and a lantern, beckoning the way along a misty forest path.'],
  ['blacksmith', 'A village blacksmith: a strong smith with a hammer at a glowing anvil in a forge, sparks flying, tools on the wall.'],
];
for (const [id, p] of NPCS) add('figures', id, p);

// 兜底立牌：哪个对手的立牌没画好 / 没加载出来，战斗动画里就站这一个
add('monsters', 'unknown_foe', 'A mysterious generic foe for any unknown enemy: a tall hooded shadowy figure in a ragged dark cloak, face hidden in darkness with two faintly glowing amber eyes, a crooked blade in one hand, menacing stance.');

writeFileSync(FILE, JSON.stringify(d, null, 1) + '\n');
console.log(`新增 ${n} 条`);
