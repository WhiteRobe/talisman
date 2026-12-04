// 扩展的徽记和主色（卡背同一套配色，一眼认出是哪个扩展）：卡牌图鉴、宝库共用
export const PACK_LOOK: Record<string, [string, string]> = {
  base: ['talisman', '#c89a3a'], dungeon: ['key', '#a86a38'], city: ['castle', '#c0462e'], highland: ['mountain', '#7a98c0'], woodland: ['tree', '#6a9a3a'],
  dragon: ['dragon', '#c0302a'], cataclysm: ['fire', '#d06a20'], deep_realms: ['gate', '#7a80d0'], reaper: ['reaper', '#8a8a96'], frostmarch: ['scale', '#8ac8e8'],
  sacred_pool: ['heal', '#58b0c0'], blood_moon: ['werewolf', '#b0283a'], firelands: ['fire', '#e8762a'], harbinger: ['harbinger', '#a050c8'],
  nether_realm: ['hex', '#40b088'], promo: ['reward', '#e0b040'],
};
export const packLook = (id: string) => PACK_LOOK[id] ?? ['misc', '#c89a3a'];
