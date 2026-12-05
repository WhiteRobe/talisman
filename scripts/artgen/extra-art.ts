// 第三批美术：替换立绘对应的立牌（standees/<角色>_<变体>，参考图是这套替换立绘本身）和每个结局的全屏结局画面（finales/<结局 id>）。
// 写进 ui-assets.json（幂等）。用法：npx tsx scripts/artgen/extra-art.ts，然后
//   codex-gen.ts --manifest scripts/artgen/ui-assets.json --only finales / --only standees
import { readFileSync, writeFileSync } from 'node:fs';
import { REWARDS } from '../../src/shared/rewards';

const FILE = 'scripts/artgen/ui-assets.json';
const PROMPTS = 'scripts/artgen/prompts.json';
type Item = { kind: string; id: string; prompt: string; traits?: string; ref?: string };
const d = JSON.parse(readFileSync(FILE, 'utf8')) as { kinds: Record<string, unknown>; items: Item[] };
const prompts = JSON.parse(readFileSync(PROMPTS, 'utf8')) as { items: { kind: string; id: string; prompt: string }[] };
const have = new Set(d.items.map((x) => `${x.kind}/${x.id}`));
let n = 0;
const add = (it: Item) => {
  if (have.has(`${it.kind}/${it.id}`)) return;
  d.items.push(it);
  n++;
};

// ---------- 替换立绘的立牌 ----------
const baseTraits = new Map(d.items.filter((x) => x.kind === 'standees').map((x) => [x.id, x.traits ?? '']));
for (const r of REWARDS.filter((x) => x.kind === 'portrait')) {
  const p = prompts.items.find((x) => x.kind === 'characters' && x.id === r.key)?.prompt ?? '';
  const scene = p.match(/character: the same (.*?) Identity that must/)?.[1] ?? '';
  add({
    kind: 'standees', id: r.key,
    prompt: `The ${r.variant} alternate version of this character: ${scene}`,
    traits: `${baseTraits.get(r.char!) || 'same person as the reference'}; wear exactly the outfit, colours, armour and props of this alternate version as shown in the reference image (not the original costume).`,
  });
}

// ---------- 结局画面 ----------
d.kinds.finales = {
  aspect: '16:9', width: 1600, thumb: 480, alpha: false, fit: 'card', quality: 78,
  style: 'Epic wide cinematic finale illustration for the fantasy board game Talisman, hand-painted oil and gouache in the style of classic 1990s Games Workshop fantasy art, dramatic lighting, rich colours, visible brushstrokes, a sense of triumph and destiny. Keep the lower third and centre slightly darker and calmer so a victory title and a hero portrait can be overlaid. No text, no letters, no border, no watermark. Scene:',
};
const END: Record<string, string> = {
  command: 'a lone hero standing atop the glowing Crown of Command in the heart of the realm, the crown blazing with golden power, lightning arcing out across the whole land below',
  winner_takes_all: 'the last hero standing alone on a ruined battlefield at dawn, fallen rivals and broken weapons all around, a single shaft of light on the victor',
  end_crown_and_sceptre: 'a hero seated on a throne holding a golden crown and a jewelled sceptre, the sceptre unleashing commanding waves of power across the land',
  end_ice_queen: 'the shattered throne of the Ice Queen in a vast frozen palace, crystal shards and snow swirling, the hero triumphant amid the melting ice',
  end_warlock_quests: 'a warlock\'s cave filled with completed quest scrolls burning with golden light, the warlock bowing to the hero who has fulfilled every task',
  end_assassins_guild: 'a dark guild hall of hooded assassins raising daggers in salute to a new guildmaster, candlelit wanted posters on the walls',
  end_merchants_guild: 'a grand merchants\' guild hall overflowing with gold coins and treasure, a hero arriving at the crown with chests of riches',
  end_thieves_guild: 'a hidden thieves\' den beneath the city full of stolen treasure, masked rogues cheering a new master thief',
  end_eagle_king: 'the giant Eagle King falling from the sky over snowy highland peaks, feathers scattering, the hero on a mountain summit',
  end_battle_royale: 'a chaotic last melee of heroes clashing at the Crown of Command, swords and spells flashing, one champion rising above the fray',
  end_hand_of_doom: 'a colossal skeletal Hand of Doom reaching out of a storm over the crown, a defiant hero standing against it',
  end_wanderlust: 'a hero at the end of a long winding road through every land, dungeon gates, city towers, highland peaks and woodland paths behind',
  end_war_of_seasons: 'a sky split between light and dark seasons, sunlit summer on one side and dark winter on the other, a hero balancing both at the centre',
  end_judged_by_fate: 'giant cosmic scales of fate weighing a hero\'s soul beneath a starry sky, golden threads of destiny',
  end_demon_lord: 'a horned Demon Lord collapsing in a hellish fiery chasm, the hero holding up a radiant talisman',
  end_judgement_day: 'a heavenly court of light and dark tokens raining from the sky over the crown, the righteous bathed in golden light',
  end_sacred_pool: 'a shimmering sacred pool in a moonlit grove, a white horse at its edge, a hero blessed by its radiant waters',
  end_blood_moon_werewolf: 'a monstrous werewolf beneath a huge blood-red moon, howling as it is defeated by a hero with a silver blade',
  end_horrible_black_void: 'a terrifying swirling black void devouring the crown and everything around it, stars being sucked into darkness',
  end_lightbearers: 'a procession of good heroes holding radiant lanterns driving back the darkness across the land',
  end_spreading_flames: 'the whole realm ablaze with spreading wildfire, a hero standing in the eye of the inferno at the crown',
  end_a_hero_rises: 'a hero rising on a beam of golden light above cheering crowds, fate tokens glittering like stars around them',
  end_crown_of_flame: 'a hero wearing a burning Crown of Flame, fire pouring from it as they stride through a scorched land',
  end_armageddon_crown: 'an apocalyptic sky of omens and falling stars above the crown, a hero holding back the end of the world',
  end_of_days: 'the four horsemen of the apocalypse charging across a burning sky, a lone hero facing them at the crown',
  end_dragon_king: 'the mighty Dragon King, a colossal crowned dragon, crashing down defeated before the crown, fire and smoke',
  end_domain_of_dragons: 'a sky full of dragons of every colour circling a dragon tower, a hero raising a sword at its summit',
  end_dragon_slayers: 'three great dragon lords, red, green and gold, slain at the foot of the dragon tower, heroes holding up dragon scales',
  end_pandoras_box: 'an ornate Pandora\'s box opened, swirling spirits and plagues escaping into the sky, a lone survivor shielding the last light of hope',
  end_the_gauntlet: 'a hero running a deadly gauntlet through a nether corridor of traps, blades and fire, reaching the crown at the end',
  end_the_hunt: 'a hero hunter standing over nether beasts in a misty otherworldly forest, trophies of the hunt',
  end_crown_of_command: 'the Crown of Command glowing on its pedestal, a hero casting the command spell, waves of golden power rolling across the land',
  end_danse_macabre: 'a macabre dance of skeletons and Death himself around the crown under a pale moon, the hero leading the dance',
  end_eternal_crown: 'an eternal crown of starlight floating above the realm, time frozen around a hero who has claimed immortality',
  end_cult_of_the_damned: 'a dark cult of hooded figures chanting in a ruined chapel, a hero seizing their sinister relic',
  end_lands_of_wonder: 'a wondrous dreamlike land of floating islands, giant flowers and impossible castles, a hero gazing in awe',
  end_one_talisman: 'a single golden talisman glowing like a sun in a hero\'s raised hand, all other talismans crumbling to dust around',
};
for (const [id, scene] of Object.entries(END)) add({ kind: 'finales', id, prompt: `${scene}.` });

writeFileSync(FILE, JSON.stringify(d, null, 1) + '\n');
console.log(`新增 ${n} 条`);
