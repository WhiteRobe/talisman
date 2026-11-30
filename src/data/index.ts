import type { CardDef, CharacterDef } from './types';
import { BASE_CARDS } from './cards';
import { BASE_CHARACTERS } from './characters';
import { REAPER_CARDS, REAPER_CHARACTERS } from './reaper';
import { DUNGEON_CARDS, DUNGEON_CHARACTERS } from './dungeon';
import { FROSTMARCH_CARDS, FROSTMARCH_CHARACTERS } from './frostmarch';
import { CITY_CARDS, CITY_CHARACTERS } from './city';
import { HIGHLAND_CARDS, HIGHLAND_CHARACTERS } from './highland';
import { WOODLAND_CARDS, WOODLAND_CHARACTERS } from './woodland';
import { SACRED_POOL_CARDS, SACRED_POOL_CHARACTERS } from './sacred_pool';
import { BLOOD_MOON_CARDS, BLOOD_MOON_CHARACTERS } from './blood_moon';
import { FIRELANDS_CARDS, FIRELANDS_CHARACTERS } from './firelands';
import { HARBINGER_CARDS, HARBINGER_CHARACTERS } from './harbinger';
import { DRAGON_CARDS, DRAGON_CHARACTERS } from './dragon';
import { NETHER_CARDS } from './nether_realm';
import { DEEP_REALMS_CARDS } from './deep_realms';
import { PROMO_CARDS } from './promo';
import { CATACLYSM_CARDS, CATACLYSM_CHARACTERS } from './cataclysm';

export * from './types';
export * from './cards';
export * from './characters';
export * from './board';
export * from './reaper';
export * from './dungeon';
export * from './frostmarch';
export * from './city';
export * from './highland';
export * from './woodland';
export * from './sacred_pool';
export * from './blood_moon';
export * from './firelands';
export * from './harbinger';
export * from './dragon';
export * from './nether_realm';
export * from './deep_realms';
export * from './promo';
export * from './cataclysm';

/** 已收录的内容包 */
export const PACKS: { id: string; name: string; desc: string }[] = [
  { id: 'base', name: '基础游戏', desc: '修订第四版' },
  { id: 'reaper', name: '收割者', desc: '90 张冒险牌、26 张法术、4 名角色；可选死神与术士任务卡' },
  { id: 'dungeon', name: '地下城', desc: '29 格地牢版图、128 张地下城牌、10 件宝藏、20 张法术、5 名角色' },
  { id: 'frostmarch', name: '冰霜之地', desc: '84 张冒险牌、20 张法术、24 张术士任务、3 张替代结局、4 名角色' },
  { id: 'highland', name: '高地', desc: '29 格高地版图、142 张高地牌、12 张冒险牌、10 张法术、4 件圣物、3 张替代结局、6 名角色' },
  { id: 'woodland', name: '林地', desc: '29 格林地版图、103 张林地牌、10 张冒险牌、20 张路途、14 张天命、5 张法术、3 张替代结局、5 名角色；光明 / 黑暗命运' },
  { id: 'sacred_pool', name: '圣池', desc: '72 张冒险牌、16 张法术、24 张任务奖励（可选）、12 张马厩牌、3 张替代结局、4 名角色' },
  { id: 'blood_moon', name: '血月', desc: '111 张冒险牌、10 张法术、白天 / 夜晚、狼人与狼化、3 张替代结局、3 名角色' },
  { id: 'firelands', name: '火焰之地', desc: '81 张冒险牌、19 张法术、19 张地形牌、火域标记、3 张替代结局、4 名角色' },
  { id: 'harbinger', name: '先驱者', desc: '75 张先驱者牌、10 张法术、4 套预兆（32 张）、10 张地形牌、先驱者人偶、2 张替代结局、3 名角色' },
  { id: 'dragon', name: '龙', desc: '168 张龙牌（三位龙主各 56 张）、龙标记与龙鳞、龙王之争、内域覆盖板（龙之国度 / 龙之塔）、3 张替代结局、6 名角色' },
  { id: 'cataclysm', name: '大灾变', desc: '整块替换主版图、居民牌与遗物、护符牌堆、47 张冒险牌、10 张法术、24 张购买牌、6 张术士任务、10 张地形牌、4 张替代结局、5 名角色' },
  { id: 'nether_realm', name: '冥界', desc: '36 张冥界牌、3 张替代结局（潘多拉魔盒、试炼长廊、狩猎）；冥界牌只在这三张结局下使用' },
  { id: 'deep_realms', name: '深渊国度', desc: '城市与地下城之间的 6 格（鼠后巢穴、亡灵领主领域）、20 张桥牌、20 张隧道牌、陷阱；需要同时启用城市和地下城' },
  { id: 'promo', name: '促销卡', desc: '教官、二重身 2 张冒险牌，谕令王冠、死亡之舞 2 张替代结局' },
  { id: 'city', name: '城市', desc: '30 格城市版图、82 张城市牌、5 家商店牌堆、18 张通缉令、3 张替代结局、6 名角色' },
];

/** 所有内容包的卡牌和角色（开局时按启用的包过滤） */
export const CARDS: CardDef[] = [...BASE_CARDS, ...REAPER_CARDS, ...DUNGEON_CARDS, ...FROSTMARCH_CARDS, ...CITY_CARDS, ...HIGHLAND_CARDS, ...WOODLAND_CARDS, ...SACRED_POOL_CARDS, ...BLOOD_MOON_CARDS, ...FIRELANDS_CARDS, ...HARBINGER_CARDS, ...DRAGON_CARDS, ...NETHER_CARDS, ...DEEP_REALMS_CARDS, ...PROMO_CARDS, ...CATACLYSM_CARDS];
export const CARD: Record<string, CardDef> = Object.fromEntries(CARDS.map((x) => [x.id, x]));
export const CHARACTERS: CharacterDef[] = [...BASE_CHARACTERS, ...REAPER_CHARACTERS, ...DUNGEON_CHARACTERS, ...FROSTMARCH_CHARACTERS, ...CITY_CHARACTERS, ...HIGHLAND_CHARACTERS, ...WOODLAND_CHARACTERS, ...SACRED_POOL_CHARACTERS, ...BLOOD_MOON_CHARACTERS, ...FIRELANDS_CHARACTERS, ...HARBINGER_CHARACTERS, ...DRAGON_CHARACTERS, ...CATACLYSM_CHARACTERS];
export const CHARACTER: Record<string, CharacterDef> = Object.fromEntries(CHARACTERS.map((x) => [x.id, x]));
