// 成就徽章：每个成就一枚手绘圆形奖章（铜 / 银 / 金边按稀有度），替换原来的 emoji。写进 ui-assets.json 的 medals 类（幂等）。
// 用法：npx tsx scripts/artgen/ach-medals.ts，然后 codex-gen.ts --manifest scripts/artgen/ui-assets.json --only medals
import { readFileSync, writeFileSync } from 'node:fs';
import { ACHIEVEMENTS } from '../../src/shared/achievements';

const FILE = 'scripts/artgen/ui-assets.json';
const RIM = { bronze: 'a bronze rim', silver: 'a polished silver rim', gold: 'a burnished gold rim with tiny gems' } as const;
/** 每个成就的图案 */
const EMBLEM: Record<string, string> = {
  first_game: 'a worn leather boot on a dirt road', first_fight: 'a short sword with a small spark of victory', first_talisman: 'a glowing talisman amulet',
  first_crown: 'a jewelled crown on a stone pedestal', first_win: 'a golden trophy cup with laurels', upset_5: 'a small knight outweighing a giant on a balance scale',
  streak_5: 'a sword wreathed in flame', streak_10: 'two crossed swords blazing with fire', clutch: 'a single red heart cracked but still glowing',
  pvp_win: 'two crossed duelling rapiers', dragon_king: 'a crowned dragon skull pierced by a sword', win_good: 'a radiant white sun with angel wings',
  win_neutral: 'a balanced yin-yang of light and dark stone', win_evil: 'a horned demon mask with red eyes', comeback: 'a phoenix rising from a gravestone',
  chars_10: 'a pair of theatre masks', chars_base: 'an open book of tiny hero portraits', chars_all: 'a starry cosmos full of tiny figures',
  end_dungeon: 'a dungeon key over a dark stair', end_frostmarch: 'an ice crystal crown', end_city: 'city towers behind a wall',
  end_highland: 'a snowy mountain peak with an eagle', end_woodland: 'an ancient oak with a glowing path', end_sacred_pool: 'a sacred pool with a white horse',
  end_blood_moon: 'a blood-red full moon with a wolf silhouette', end_firelands: 'a burning sun over desert dunes', end_harbinger: 'a hooded harbinger with an omen eye',
  end_dragon: 'a dragon wing over a tower', end_nether_realm: 'a swirling purple nether portal', end_cataclysm: 'a cracked world split by fire',
  endings_5: 'a folded map with five wax seals', talisman_3: 'three talismans fanned out', objects_10: 'an overstuffed adventurer backpack',
  followers_5: 'five small followers marching in a row', str_12: 'a flexed muscular arm', craft_12: 'a glowing crystal ball with runes',
  toad_win: 'a toad wearing a crown', reaper_3: 'a grim reaper scythe narrowly missing a boot', die_3: 'a coffin with a cracked lid',
  regions_5: 'a compass rose over a map', games_10: 'a foaming tavern tankard', games_50: 'a stone castle keep', wins_10: 'a crown with ten jewels',
  kills_25: 'a hunting bow with arrows', kills_100: 'a battle-scarred shield', first_spell: 'a magic wand with sparkles', first_buy: 'a coin purse under a hanging shop sign',
  first_quest: 'a sealed warlock scroll', pvp_3: 'three crossed rapiers', big_hit_20: 'a lightning bolt striking a sword', psy_win_5: 'a glowing brain with psychic rays',
  no_hurt_crown: 'a crown resting on an unbroken shield', quick_crown: 'a winged boot racing toward a crown', psy_only_win: 'a third eye radiating light',
  fate_free_win: 'a single die lying face down', casts_10: 'a whirlwind of magic sparks', fate_10: 'a spinning wheel of fate', spells_4: 'four spell cards fanned',
  str_craft_10: 'a sword and a wizard staff crossed', shop_5: 'a merchant stall with goods', gold_15: 'a towering stack of gold coins', wonchars_4: 'four hero banners',
  wonchars_base: 'a page of fourteen stamped seals', slay_dark_lord: 'a broken dark lord helm', bounty_3: 'three wanted posters pinned by a dagger',
  slay_eagle_king: 'a falling crowned eagle', destiny_3: 'three four-leaf clovers', deep_ruler: 'a crown over a dark abyss', deep_both: 'a double crown with a rat and a skull',
  scales_3: 'three dragon scales in red, green and blue', dragon_tower: 'a tall tower with a crown at the top', one_talisman: 'a single golden talisman glowing alone',
  magic_lamp: 'a brass magic lamp with blue smoke', werewolf: 'a wolf howling at the moon', nether_hunt: 'a target pierced by four arrows',
  pandora: 'an open ornate box with escaping wisps', ice_queen_hit: 'a cracked ice crown', demon_lord_hit: 'a cracked horned demon head',
  endings_10: 'a marble column wrapped with ten scrolls', extra_turn: 'an hourglass with a golden arrow', petrified: 'a grey stone statue of an adventurer',
  poor_win: 'an empty turned-out coin purse with a leaf', light_win: 'a single white feather', align_3: 'a wheat stalk bending three ways',
  long_game: 'an old clock with a long pendulum', games_200: 'a grand pagoda fortress', wins_50: 'a crown encrusted with diamonds', kills_500: 'a skull with crossed swords',
  casts_50: 'an apprentice spellbook', casts_200: 'a wizard hat with stars', pvp_25: 'an arena colosseum', quests_10: 'a warlock hand holding scrolls',
  talismans_20: 'a necklace of many talismans',
};

const d = JSON.parse(readFileSync(FILE, 'utf8')) as { kinds: Record<string, unknown>; items: { kind: string; id: string; prompt: string }[] };
d.kinds.medals = {
  aspect: '1:1', width: 128, thumb: 0, alpha: true, fit: 'square', quality: 86,
  style: 'Round achievement medal for a fantasy board game, in the style of classic 1990s Games Workshop Talisman components: one bold painted emblem in the centre of a circular medallion, thick dark brown outline, soft top-left lighting, gentle bevel, rich enamel colours, simple silhouette readable at 32 pixels, centred with generous padding. Isolated on a perfectly flat pure white (#FFFFFF) background with no shadow, no ribbon, no text, no scenery. Medal:',
};
const have = new Set(d.items.filter((x) => x.kind === 'medals').map((x) => x.id));
let n = 0;
for (const a of ACHIEVEMENTS) {
  if (!EMBLEM[a.id]) throw new Error(`缺图案：${a.id}`);
  if (have.has(`ach_${a.id}`)) continue;
  d.items.push({ kind: 'medals', id: `ach_${a.id}`, prompt: `${EMBLEM[a.id]}, on a medallion with ${RIM[a.rarity]}.` });
  n++;
}
writeFileSync(FILE, JSON.stringify(d, null, 1) + '\n');
console.log(`新增 ${n} 枚`);
