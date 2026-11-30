import type { CardDef, CharacterDef } from './types';
import { BASE_CARDS } from './cards';
import { BASE_CHARACTERS } from './characters';
import { REAPER_CARDS, REAPER_CHARACTERS } from './reaper';
import { DUNGEON_CARDS, DUNGEON_CHARACTERS } from './dungeon';

export * from './types';
export * from './cards';
export * from './characters';
export * from './board';
export * from './reaper';
export * from './dungeon';

/** 已收录的内容包 */
export const PACKS: { id: string; name: string; desc: string }[] = [
  { id: 'base', name: '基础游戏', desc: '修订第四版' },
  { id: 'reaper', name: '收割者', desc: '90 张冒险牌、26 张法术、4 名角色；可选死神与术士任务卡' },
  { id: 'dungeon', name: '地下城', desc: '29 格地牢版图、128 张地下城牌、10 件宝藏、20 张法术、5 名角色' },
];

/** 所有内容包的卡牌和角色（开局时按启用的包过滤） */
export const CARDS: CardDef[] = [...BASE_CARDS, ...REAPER_CARDS, ...DUNGEON_CARDS];
export const CARD: Record<string, CardDef> = Object.fromEntries(CARDS.map((x) => [x.id, x]));
export const CHARACTERS: CharacterDef[] = [...BASE_CHARACTERS, ...REAPER_CHARACTERS, ...DUNGEON_CHARACTERS];
export const CHARACTER: Record<string, CharacterDef> = Object.fromEntries(CHARACTERS.map((x) => [x.id, x]));
