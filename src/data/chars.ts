// 所有角色（不含卡牌）：首页、成就、外观、存档列表只要角色，从这里取就不会把整包卡牌数据拉进首屏。
// data/index.ts 原样转出 CHARACTERS / CHARACTER，引擎和对局照旧从 data 取。
import type { CharacterDef } from './types';
import { BASE_CHARACTERS } from './characters';
import { REAPER_CHARACTERS } from './reaper-chars';
import { DUNGEON_CHARACTERS } from './dungeon-chars';
import { FROSTMARCH_CHARACTERS } from './frostmarch-chars';
import { CITY_CHARACTERS } from './city-chars';
import { HIGHLAND_CHARACTERS } from './highland-chars';
import { WOODLAND_CHARACTERS } from './woodland-chars';
import { SACRED_POOL_CHARACTERS } from './sacred_pool-chars';
import { BLOOD_MOON_CHARACTERS } from './blood_moon-chars';
import { FIRELANDS_CHARACTERS } from './firelands-chars';
import { HARBINGER_CHARACTERS } from './harbinger-chars';
import { DRAGON_CHARACTERS } from './dragon-chars';
import { CATACLYSM_CHARACTERS } from './cataclysm-chars';

export const CHARACTERS: CharacterDef[] = [...BASE_CHARACTERS, ...REAPER_CHARACTERS, ...DUNGEON_CHARACTERS, ...FROSTMARCH_CHARACTERS, ...CITY_CHARACTERS, ...HIGHLAND_CHARACTERS, ...WOODLAND_CHARACTERS, ...SACRED_POOL_CHARACTERS, ...BLOOD_MOON_CHARACTERS, ...FIRELANDS_CHARACTERS, ...HARBINGER_CHARACTERS, ...DRAGON_CHARACTERS, ...CATACLYSM_CHARACTERS];
export const CHARACTER: Record<string, CharacterDef> = Object.fromEntries(CHARACTERS.map((x) => [x.id, x]));
