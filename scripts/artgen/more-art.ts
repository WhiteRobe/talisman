// 第四批美术：扩展徽记（emblems/<扩展>）、页面氛围底图（scenes/<页面>）、规则手册章节头图（vignettes/<章节>）、
// 新功能图标（icons/…）、应用图标（brand/app）。写进 ui-assets.json（幂等）。用法：npx tsx scripts/artgen/more-art.ts，然后
//   codex-gen.ts --manifest scripts/artgen/ui-assets.json --only emblems / scenes / vignettes / icons / brand
import { readFileSync, writeFileSync } from 'node:fs';

const FILE = 'scripts/artgen/ui-assets.json';
type Item = { kind: string; id: string; prompt: string };
const d = JSON.parse(readFileSync(FILE, 'utf8')) as { kinds: Record<string, unknown>; items: Item[] };
const have = new Set(d.items.map((x) => `${x.kind}/${x.id}`));
let n = 0;
const add = (kind: string, id: string, prompt: string) => {
  if (have.has(`${kind}/${id}`)) return;
  d.items.push({ kind, id, prompt });
  n++;
};

// ---------- 扩展徽记 ----------
d.kinds.emblems = {
  aspect: '1:1', width: 128, thumb: 0, alpha: true, fit: 'square', quality: 86,
  style: 'Heraldic expansion emblem for the fantasy board game Talisman, in the style of classic 1990s Games Workshop components: one bold painted symbol set on a small round shield-shaped medallion of burnished metal with an enamel field in the given colour, thick dark brown ink outline, soft top-left lighting, gentle bevel, centred with generous even padding, simple silhouette readable at 24 pixels. No text, no letters. Isolated on a perfectly flat pure white (#FFFFFF) background with no cast shadow. Emblem:',
};
const PACKS: Record<string, string> = {
  base: 'the golden Crown of Command with a small glowing talisman pendant hanging beneath it, on an amber-gold field',
  reaper: 'a hooded grim reaper\'s scythe crossing a small hourglass, on an ash-grey field',
  dungeon: 'a heavy iron dungeon key in front of a dark arched stone doorway, on a rust-brown field',
  frostmarch: 'a sharp six-pointed ice crystal with a tiny crown of frost, on a pale ice-blue field',
  city: 'a walled city gate with two red-roofed towers and a pennant, on a brick-red field',
  highland: 'a snow-capped mountain peak with a spread-winged eagle above it, on a slate-blue field',
  woodland: 'an ancient gnarled oak tree with a glowing green leaf, on a moss-green field',
  sacred_pool: 'a crystal-clear sacred pool with a white unicorn horn above rippling water, on a turquoise field',
  blood_moon: 'a huge blood-red full moon with a howling wolf head silhouette, on a crimson field',
  firelands: 'a roaring flame shaped like a fiery djinn, on a bright orange field',
  harbinger: 'a dark winged harbinger angel figure with a single glowing eye, on a violet field',
  dragon: 'a coiled red dragon head with open jaws and curved horns, on a deep red field',
  cataclysm: 'a cracked earth fissure split by a jagged lightning bolt and falling meteor, on a burnt-orange field',
  nether_realm: 'a swirling green nether portal ring with a small skull at its centre, on a jade-green field',
  deep_realms: 'a starry abyssal gate of indigo light opening into a deep chasm, on an indigo field',
  promo: 'a golden five-pointed star medallion with a ribbon, on a gold field',
};
for (const [id, p] of Object.entries(PACKS)) add('emblems', id, `${p}.`);

// ---------- 页面氛围底图（铺在页面后面，压暗、模糊着用） ----------
d.kinds.scenes = {
  aspect: '16:9', width: 1600, thumb: 480, alpha: false, fit: 'card', quality: 76,
  style: 'Wide atmospheric background painting for a menu screen of the fantasy board game Talisman, hand-painted oil and gouache in the style of classic 1990s Games Workshop fantasy art, warm candlelit palette, soft focus, low contrast, the centre of the image calm and darker so menus and text can sit on top, interesting detail only near the edges. No people in the foreground centre, no text, no letters, no border, no watermark. Scene:',
};
const SCENES: Record<string, string> = {
  online: 'a crowded fantasy tavern common room at night, adventurers of every race gathered around long wooden tables, maps and dice, a roaring hearth, lanterns hanging from beams',
  room: 'a cosy private back room of an inn prepared for a game, a round oak table with an unfolded Talisman game board, empty chairs waiting, candles and goblets, a door ajar',
  play: 'a hall of heroes where many adventurers\' portraits, armour and weapons hang on stone walls, a gilded archway leading to a sunlit road, choosing a hero',
  stats: 'an old scholar\'s library of chronicles, tall shelves of leather tomes, an open book of deeds on a lectern, quills and candles, dust motes in light',
  rank: 'a grand hall of fame with marble statues of legendary champions on pedestals, golden banners and laurel wreaths, a shaft of light from a high window',
  replay: 'a mystic scrying chamber, a silver basin and crystal ball showing swirling memories of past battles, star charts on the walls, blue moonlight',
  vault: 'a treasure vault deep beneath a castle, chests overflowing with gold, jewelled crowns, painted portraits and banners stacked against stone pillars, torchlight',
  shop: 'a cluttered fantasy merchant\'s emporium, shelves of potions, enchanted armour, painted portraits and curios, golden scales on the counter, warm lamplight',
};
for (const [id, p] of Object.entries(SCENES)) add('scenes', id, `${p}.`);

// ---------- 规则手册章节头图（横幅，书页里用） ----------
d.kinds.vignettes = {
  aspect: '16:9', width: 960, thumb: 0, alpha: false, fit: 'card', quality: 78,
  style: 'Small wide illustration for a chapter heading of an old fantasy rulebook for the board game Talisman, hand-painted ink and watercolour in the style of classic 1990s Games Workshop rulebook art, warm parchment tones, soft vignette fading to pale parchment at the edges, the subject clear in the middle band. No text, no letters, no border, no watermark. Subject:',
};
const CHAPTERS: Record<string, string> = {
  goal: 'a hero reaching the Crown of Command on its glowing pedestal at the heart of the realm',
  turn: 'a hero rolling a large six-sided die on a road, choosing between two paths at a signpost',
  regions: 'a bird\'s-eye view of three concentric lands: green outer fields, rocky middle hills and a dark inner valley around a crown',
  cards: 'adventure cards fanned out on a table: a monster, a treasure, a stranger and a strange place',
  combat: 'a warrior locked in battle with an ogre, swords and claws clashing, dice flying',
  stats: 'an adventurer\'s belongings laid out: sword, gold coins, a spell scroll, a lantern, strength and craft tokens',
  spaces: 'a village with a chapel, a tavern and a city market along a winding road',
  rulings: 'a wise old sage with a quill writing judgements in a great book beside an hourglass',
  keys: 'a scribe\'s desk with a battle log scroll, keys and small wax seals',
  reaper: 'the grim reaper in a black hood walking the roads with his scythe',
  dungeon: 'stone steps descending into a torchlit dungeon full of treasure and monsters, the Lord of Darkness on his throne',
  frostmarch: 'a frozen land of ice and snow ruled by the Ice Queen on a crystal throne',
  city: 'a bustling walled city with shops, a guild hall, a jail and a tavern',
  highland: 'windswept highland peaks with a mighty eagle and an ancient lost city',
  woodland: 'a deep enchanted forest of twisting paths, fairy lights and a witch\'s tree',
  sacred_pool: 'a sacred pool in a moonlit temple courtyard, a unicorn drinking from it',
  blood_moon: 'a village under a huge blood-red moon, a werewolf prowling at the edge',
  firelands: 'a scorching volcanic land with djinn of flame rising from lava',
  harbinger: 'a dark harbinger angel descending from storm clouds bringing omens of doom',
  dragon: 'a towering dragon tower with three great dragons circling it',
  cataclysm: 'a realm torn apart by earthquakes and falling stars, ruins and new chasms',
  nether_realm: 'a ghostly green nether realm of portals and strange spectral creatures',
  deep_realms: 'a deep underground abyss of glowing crystals and shadowy gates',
  promo: 'a small heap of rare collector cards and golden coins on a velvet cloth',
};
for (const [id, p] of Object.entries(CHAPTERS)) add('vignettes', id, `${p}.`);

// ---------- 新功能图标（和原有 icons 同一种画风） ----------
const ICONS: Record<string, string> = {
  daily: 'a small parchment task scroll with a red wax seal and a tick mark, symbol of daily tasks.',
  daily_easy: 'a single small bronze star on a ribbon, symbol of an easy daily task.',
  daily_mid: 'two silver stars on a ribbon, symbol of a medium daily task.',
  daily_hard: 'three blazing gold stars on a ribbon, symbol of a hard daily task.',
  podium: 'a three-step winners\' podium of carved stone with a small gold laurel on top, symbol of a leaderboard.',
  laurel: 'a golden laurel wreath, symbol of a champion and ranking.',
  undo: 'a curved arrow turning back around a small hourglass, symbol of undoing a move.',
  reconnect: 'two golden chain links snapping back together with a small spark, symbol of reconnecting.',
  offline: 'a broken golden chain link, symbol of a lost connection.',
  hourglass: 'an ornate brass hourglass with flowing red sand, symbol of waiting your turn.',
  chronicle: 'a thick leather-bound chronicle book with a gold clasp, symbol of game records.',
  replay: 'a crystal scrying orb on a brass stand showing a swirl of memory, symbol of watching a replay.',
};
for (const [id, p] of Object.entries(ICONS)) add('icons', id, p);

// ---------- 应用图标 ----------
d.kinds.brand = {
  aspect: '1:1', width: 512, thumb: 0, alpha: false, fit: 'square', quality: 88,
  style: 'App icon for the fantasy board game Talisman, hand-painted in the style of classic 1990s Games Workshop art: one bold central emblem filling about 70% of a rounded square, rich deep background colour, strong silhouette readable at 32 pixels, gilded metal and enamel. No text, no letters, no border. Emblem:',
};
add('brand', 'app', 'the golden Crown of Command with a glowing talisman gem at its centre, on a deep midnight-blue background with a faint starry sky.');

writeFileSync(FILE, JSON.stringify(d, null, 1) + '\n');
console.log(`新增 ${n} 条`);
