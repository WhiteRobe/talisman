// 世界事件 → 全图特效的种类（vfx/WorldFx 画）。单独一个文件、不带界面依赖，测试可以直接读。
export type WorldKind = 'storm' | 'rain' | 'snow' | 'sand' | 'fire' | 'quake' | 'swarm' | 'toads' | 'stars' | 'dark' | 'mist' | 'toxic' | 'vortex' | 'flood' | 'holy';

/** 事件牌 → 特效（只收“整片天地都变了”的那种；只影响抽到者本人的事件不放） */
export const WORLD_FX: Record<string, WorldKind> = {
  storm: 'storm', electrical_storm: 'storm', apocalypse_storm: 'storm', whirlwind: 'storm',
  restoring_rains: 'rain',
  blizzard: 'snow', blizzard_h: 'snow', snowdrifts: 'snow', howl_of_the_wendigo: 'snow', ragnarok: 'snow',
  sandstorm: 'sand',
  fire_storm: 'fire', magma_storm: 'fire', reign_of_fire: 'fire', eruption: 'fire', volcanic_eruption: 'fire', emerging_volcano: 'fire',
  city_in_flames: 'fire', temple_in_flames: 'fire', fire: 'fire', flame_rift: 'fire', hell_on_earth: 'fire', gates_of_hell: 'fire',
  earthquake: 'quake', landslide: 'quake', cave_in: 'quake', avalanche: 'quake', tumbling_boulder: 'quake', omen_the_earth_quakes: 'quake', falling_slab: 'quake',
  plague_of_locusts: 'swarm',
  rain_of_toads: 'toads',
  falling_stars: 'stars', stars_align: 'stars', astral_conjunction: 'stars', omen_the_conjunction: 'stars',
  evil_darkness: 'dark', all_hallows_eve: 'dark', witching_hour: 'dark', fright_night: 'dark', omen_doom: 'dark',
  mysterious_mist: 'mist', moon_mist: 'mist',
  green_mist: 'toxic', pestilence: 'toxic', omen_plague: 'toxic',
  magical_vortex: 'vortex', chaos_rift: 'vortex', omen_tear_in_the_world: 'vortex',
  rising_waters: 'flood',
  divine_protection: 'holy', holy_day: 'holy', triumphant_daybreak: 'holy', aegis_of_daylight: 'holy', blinding_radiance: 'holy',
};

