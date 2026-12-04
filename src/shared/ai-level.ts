// AI 档位：单机开局页、在线房间、存档、回放、金冠币结算共用。缺省（旧存档、旧房间）一律按冒险者
export type AiLevel = 'novice' | 'adventurer';

export const AI_LEVELS: AiLevel[] = ['novice', 'adventurer'];
export const DEFAULT_AI_LEVEL: AiLevel = 'adventurer';

export const AI_LEVEL_META: Record<AiLevel, { icon: string; name: string; tip: string }> = {
  novice: { icon: '🌱', name: '新手', tip: '新手 AI：选择随意、不盯着领先者打，但不会去送死' },
  adventurer: { icon: '⚔️', name: '冒险者', tip: '冒险者 AI：算胜率、抢节奏，会针对领先的对手' },
};

/** 把任意值（旧数据里没有、或者乱填的）规整成档位 */
export const aiLevelOf = (x: unknown): AiLevel => (x === 'novice' ? 'novice' : DEFAULT_AI_LEVEL);

export const nextAiLevel = (x: AiLevel | undefined): AiLevel => (aiLevelOf(x) === 'novice' ? 'adventurer' : 'novice');
