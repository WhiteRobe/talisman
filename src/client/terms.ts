// 术语表：卡牌文字、日志、托盘问句、格子信息卡、手册正文里的游戏术语，悬停给一句解释，点一下翻到手册对应的章节。
// 用词按 docs/GLOSSARY.md；解释取自手册（src/client/manual.ts）。manual 是手册章节 id。
export interface Term {
  /** 统一叫法 */
  term: string;
  /** 文字里的其他写法（同样标出来） */
  alias?: string[];
  /** 一句话解释 */
  tip: string;
  /** 手册章节 id */
  manual: string;
}

export const TERMS: Term[] = [
  { term: '力量', tip: '打架用的属性：战斗时攻击点数 = 力量 + 1 颗骰 + 武器、随从等加成。', manual: 'stats' },
  { term: '智力', tip: '灵能战斗用的属性，也决定能带几个法术（3 带 1 个，4–5 带 2 个，6 以上带 3 个）。', manual: 'stats' },
  { term: '生命', tip: '掉到 0 就阵亡。“治疗”最多补满到生命值，“获得生命”可以超过。', manual: 'stats' },
  { term: '光明命运', alias: ['光明 / 黑暗命运'], tip: '林地规则：命运分成 ☀ 光明和 ☾ 黑暗两种，哪种多就偏向哪边；有些效果只能花某一种。', manual: 'woodland' },
  { term: '黑暗命运', tip: '林地规则：☾ 黑暗的命运点。落后的一方可以花 1 点黑暗命运，逼领先的对手重掷攻击骰。', manual: 'woodland' },
  { term: '命运', tip: '花 1 点命运，可以重掷自己的一颗骰子（重掷的结果必须接受）。', manual: 'stats' },
  { term: '金币', tip: '在村庄、城市买装备、治伤，有时也能付钱免灾。', manual: 'stats' },
  { term: '战利品', tip: '打死的敌人留在你面前。普通敌人的力量加起来够 7 点，交掉换 1 点力量；灵体的智力够 7 点，换 1 点智力。多出来的不找零。', manual: 'combat' },
  { term: '护符', tip: '进烈焰谷必须带着护符。冒险牌、神殿、完成术士任务都可能拿到。', manual: 'regions' },
  { term: '谕令王冠', alias: ['王冠'], tip: '版图正中央。登上之后每回合可以施放谕令术，把其他人慢慢耗死。', manual: 'goal' },
  { term: '谕令术', tip: '站在谕令王冠上时施放：掷 1 颗骰，4–6 时其他所有人各失去 1 条生命。', manual: 'goal' },
  { term: '威能之门', tip: '中域进内域的门：选力量或智力，掷 2 颗骰，点数之和不超过那项属性就能进；失败那项属性 −1。', manual: 'regions' },
  { term: '烈焰谷', tip: '内域最后一段，通往谕令王冠；没有护符进不去。', manual: 'regions' },
  { term: '灵能战斗', tip: '比智力的战斗（对手多是灵体）：各掷 1 颗骰加上智力，大的赢；盔甲挡不住灵能战斗输掉的生命。', manual: 'combat' },
  { term: '攻击点数', tip: '力量（灵能战斗是智力）+ 攻击骰 + 各种加成，双方比大小决定胜负。', manual: 'combat' },
  { term: '战斗', tip: '各掷 1 颗骰加上力量和加成，点数大的赢。输了失去 1 条生命，平手谁都不失去生命；没赢的话这回合到此结束。', manual: 'combat' },
  { term: '回避', tip: '不和对手打，直接躲开。要有能力、法术或物品才能回避。', manual: 'combat' },
  { term: '遭遇编号', tip: '卡面类型栏右边标着“优先级”的数字：同一格的牌按它从小到大处理（1 事件，2、3 敌人，4 怪客，5 物品和随从，6 地点）。', manual: 'cards' },
  { term: '遭遇', tip: '处理一张牌或一格的效果。停下后可以遭遇这一格，或者遭遇同一格的其他角色。', manual: 'cards' },
  { term: '冒险牌', tip: '格子上写“抽 N 张”时抽的牌：事件、敌人、怪客、物品、随从、地点都有。', manual: 'cards' },
  { term: '外域', tip: '最外圈：敌人比较弱，开局在这里攒装备、攒属性。', manual: 'regions' },
  { term: '中域', tip: '中间一圈，和外域隔着风暴河：过桥要先打赢力量 9 的哨兵。这里的敌人强得多。', manual: 'regions' },
  { term: '内域', tip: '最里圈，只能从威能之门进去；每回合只走 1 格，很多格子要掷骰和属性比大小。', manual: 'regions' },
  { term: '随从', tip: '跟着你的人或动物：不占携带上限，数量不限，有的给加成。', manual: 'stats' },
  { term: '魔法物品', tip: '带魔力的物品。毁灭魔法、诅咒林地这些情况下用不了。', manual: 'stats' },
  { term: '物品', tip: '最多带 4 件（骡子之类能多带）。有些物品分善恶，阵营不对拿不了。', manual: 'stats' },
  { term: '法术', tip: '能带几个看智力；施放后弃掉。有的在自己回合开始时用，有的在战斗前或别人回合里用。', manual: 'stats' },
  { term: '阵营', alias: ['善良', '中立', '邪恶'], tip: '善良 / 中立 / 邪恶：礼拜堂、墓地等格子和不少牌按阵营有不同效果。', manual: 'spaces' },
  { term: '蟾蜍', tip: '变成蟾蜍 3 回合：物品、随从、金币都留在原地，力量和智力都只算 1。', manual: 'stats' },
  { term: '阵亡', tip: '生命掉到 0。没人登上谕令王冠之前可以换个新角色重来；有人登上之后，阵亡就直接出局。', manual: 'goal' },
  { term: '出局', tip: '彻底退出这局：有人登上谕令王冠之后阵亡，就不能再换角色了。', manual: 'goal' },
  { term: '重掷', tip: '花 1 点命运重掷自己的一颗骰子，结果必须接受。', manual: 'stats' },
  { term: '术士任务', tip: '在术士洞穴接的任务，完成后会被送回去，奖励一张护符。', manual: 'spaces' },
];

/** 文字 → 术语（含别名） */
export const TERM_BY_WORD = new Map<string, Term>();
for (const t of TERMS) for (const w of [t.term, ...(t.alias ?? [])]) TERM_BY_WORD.set(w, t);

const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** 匹配术语的正则：长的优先（“灵能战斗”先于“战斗”，“魔法物品”先于“物品”）；【】里的卡名整段跳过 */
export const TERM_RE = new RegExp(`【[^】]*】|${[...TERM_BY_WORD.keys()].sort((a, b) => b.length - a.length).map(esc).join('|')}`, 'g');
