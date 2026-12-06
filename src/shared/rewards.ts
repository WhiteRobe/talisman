// 成就奖励（外观）：客户端（宝库展示、对局里的外观）和服务端（判断解锁、校验装备）共用。
// 只改外观，不影响规则和随机数；每一类都有默认外观，没登录正式账号时全用默认。
// 获得方式：
//   成就直接解锁：成就定义里的 reward 字段（shared/achievements.ts 的 ACH_REWARDS）；
//   点数分档：累计成就点数到 POINT_TIERS 的档位；
//   角色替换立绘：用这个角色赢够几局（计数器 charwin:<角色 id>）；
//   商店：用金冠币买（shop 字段 = 价格分档，见 shared/coins.ts）。成就奖励只挂成就，商店卖的是另一批商店专属款。
import { ACH, ACHIEVEMENTS, charWinKey, pointsOf } from './achievements';
import { CHARACTER } from '../data/chars';
import { COIN_NAME, TIER_PRICE, type ShopTier } from './coins';
import { VARIANTS2, VARIANTS3 } from './portrait-variants';

/** 每类只装备一件的外观 */
export type SlotKind = 'dice' | 'board' | 'base' | 'frame' | 'title' | 'finale' | 'back' | 'kill' | 'hit' | 'avframe' | 'name' | 'land' | 'aura' | 'table';
/** 奖励类别：单件外观 + 角色替换立绘（每个角色单独选） */
export type RewardKind = SlotKind | 'portrait';

export const KIND_ZH: Record<RewardKind, { name: string; icon: string; hint: string }> = {
  dice: { name: '骰子', icon: '🎲', hint: '3D 骰子和战斗骰子的材质（只影响你自己看到的画面）' },
  board: { name: '版图画风', icon: '🗺', hint: '重绘版图的光线和季节，有重绘的版图一起换；原版扫描的“经典”随时可选（只影响你自己看到的画面）' },
  back: { name: '卡背', icon: '🂠', hint: '牌堆和抽牌动画的卡背主题，保留各牌堆的徽记和名字（只影响你自己看到的画面）' },
  base: { name: '棋子底座', icon: '♟', hint: '立牌底座和圆形棋子的外圈（在线时别人也看得到）' },
  frame: { name: '玩家卡片边框', icon: '🪪', hint: '左侧玩家卡片和对局总结里你那一行（在线时别人也看得到）' },
  title: { name: '称号', icon: '🏷', hint: '显示在名字旁边的小字（在线时别人也看得到）' },
  portrait: { name: '角色替换立绘', icon: '🖼', hint: '每个角色单独选用默认还是变体立绘：选角、角色卡头像、立牌、对局总结、图鉴里都换（在线时别人也看得到）' },
  kill: { name: '击杀特效', icon: '💥', hint: '你在战斗中杀死敌人时的演出（战斗动画为“简洁”时不播）' },
  hit: { name: '受击特效', icon: '✴', hint: '你参与的战斗里，输的一方受击时的演出（战斗动画为“简洁”时不播）' },
  finale: { name: '胜利特效', icon: '✨', hint: '你赢下一局时结局过场的特效（只影响你自己看到的画面）' },
  avframe: { name: '头像框', icon: '⭕', hint: '账号头像外面的一圈（大厅、房间座位、战绩页；别人也看得到）' },
  name: { name: '名字颜色', icon: '🖋', hint: '大厅、房间座位、战绩页里你的名字；对局日志里保留座位色，只加一道同色系的描边和下划线（别人也看得到）' },
  land: { name: '落地特效', icon: '🌀', hint: '你的棋子落到格子上时扬起的东西（设置里“棋子移动与落地”调到 0 时不播；在线时别人也看得到）' },
  table: { name: '桌面', icon: '🪵', hint: '版图下面那张桌子的材质（只影响你自己看到的画面）' },
  aura: { name: '行动光环', icon: '💫', hint: '轮到你行动时，棋子周围那圈光（在线时别人也看得到）' },
};

export const KINDS = Object.keys(KIND_ZH) as RewardKind[];
export const SLOT_KINDS = KINDS.filter((k): k is SlotKind => k !== 'portrait');

export interface RewardDef {
  /** `${kind}:${key}` */
  id: string;
  kind: RewardKind;
  key: string;
  name: string;
  desc: string;
  /** 默认外观：人人都有 */
  base?: boolean;
  /** 角色替换立绘：哪个角色、哪种变体、要用它赢几局 */
  char?: string;
  variant?: string;
  wins?: number;
  /** 商店专属：价格分档（价格见 shared/coins.ts 的 TIER_PRICE） */
  shop?: ShopTier;
  /** 商店里的替换立绘、桌面要等位图画好才上架（没画好显示“绘制中”，不卖） */
  art?: boolean;
}

const r = (kind: RewardKind, key: string, name: string, desc: string, base = false): RewardDef => ({ id: `${kind}:${key}`, kind, key, name, desc, ...(base ? { base } : {}) });

/** 立绘变体的名字 */
export const VARIANT_ZH: Record<string, string> = { night: '夜战版', gold: '黄金版', scarred: '伤痕版', frost: '雪原版', royal: '王庭版', ember: '烈焰版', storm: '雷暴版', verdant: '翠林版', shadow: '暗影版', autumn: '秋猎版', arcane: '秘法版', tide: '怒潮版', sand: '沙海版' };

const portrait = (char: string, variant: string, wins: number, desc: string): RewardDef =>
  ({ id: `portrait:${char}_${variant}`, kind: 'portrait', key: `${char}_${variant}`, name: `${CHARACTER[char]?.name ?? char}·${VARIANT_ZH[variant]}`, desc, char, variant, wins });
/** 商店专属的单件外观 */
const s = (tier: ShopTier, kind: RewardKind, key: string, name: string, desc: string): RewardDef => ({ ...r(kind, key, name, desc), shop: tier });
/** 商店专属的桌面（要等位图画好才上架） */
const st = (tier: ShopTier, key: string, name: string, desc: string): RewardDef => ({ ...s(tier, 'table', key, name, desc), art: true });
/** 商店专属的替换立绘（要等位图画好才上架） */
const sp = (char: string, variant: string, desc: string): RewardDef =>
  ({ id: `portrait:${char}_${variant}`, kind: 'portrait', key: `${char}_${variant}`, name: `${CHARACTER[char]?.name ?? char}·${VARIANT_ZH[variant]}`, desc, char, variant, shop: 'legendary', art: true });

export const REWARDS: RewardDef[] = [
  // ---------- 骰子 ----------
  r('dice', 'ivory', '象牙', '暖白的象牙骰，深红点', true),
  r('dice', 'ebony', '乌木金点', '黑亮的乌木，嵌金色圆点'),
  r('dice', 'bloodmoon', '血月红水晶', '半透明的暗红水晶，月光般的白点'),
  r('dice', 'frost', '冰霜蓝玻璃', '冷蓝色的冰玻璃，边上结着霜'),
  r('dice', 'dragon', '龙鳞', '墨绿龙鳞纹，金色点'),
  r('dice', 'bone', '骨骰', '泛黄的旧骨头，刻出的黑点'),
  r('dice', 'gold', '黄金', '整块打磨的黄金，乌金点'),
  r('dice', 'amethyst', '紫晶', '剔透的紫水晶切面，银白点'),
  r('dice', 'jade', '翡翠', '温润的碧绿翡翠，描金点'),
  r('dice', 'obsidian', '黑曜石', '漆黑的火山玻璃，边缘透出暗红'),
  r('dice', 'starlight', '星辉', '深蓝夜空里撒着星点，点数是小星星'),
  r('dice', 'rune', '青铜符文', '布满铜绿的古青铜，刻着符文'),
  r('dice', 'lava', '熔岩', '黑石里流着岩浆的裂纹，点数在发光'),
  // ---------- 版图画风（重绘版图的三张风景：同构图，光线 / 季节不同；见 BOARD_SCENE） ----------
  r('board', 'mist', '晨雾', '清晨薄雾，冷蓝的天光', true),
  r('board', 'warm', '暖阳', '午后阳光，金色暖调'),
  r('board', 'autumn', '秋色', '初秋时节，林叶转黄'),
  // ---------- 卡背 ----------
  r('back', 'classic', '经典', '各牌堆原本的卡背', true),
  r('back', 'gilded', '烫金', '深红皮面上烫着金边金纹'),
  r('back', 'bloodmoon', '血月', '暗红夜空，一轮血月托着徽记'),
  r('back', 'frost', '冰霜', '冰蓝底色，霜花和银白边框'),
  r('back', 'dragon', '龙鳞', '墨绿龙鳞铺满，金色边框'),
  r('back', 'nether', '冥界', '幽绿冥火的纹路在黑底上流动'),
  r('back', 'celestial', '星界', '深蓝星空和金色星轨'),
  r('back', 'royal', '王室', '紫红纹章布面，金冠角饰'),
  r('back', 'sun', '日轮', '朝阳色的底子，一轮金色日轮放出光芒'),
  r('back', 'sylvan', '林语', '苔绿底色，藤蔓和落叶缠着边框'),
  r('back', 'abyss', '深渊', '深紫黑的漩涡，往中间越陷越深'),
  r('back', 'flame', '烈焰', '熔金边框，底下烧着一片火海'),
  r('back', 'doom', '末日', '灰紫的天穹裂开，一只眼睛在中间睁着'),
  // ---------- 棋子底座 ----------
  r('base', 'wood', '木质', '朴素的木头底座', true),
  r('base', 'brass', '黄铜', '擦亮的黄铜包边'),
  r('base', 'silver', '白银', '冷光白银包边'),
  r('base', 'gold', '黄金', '金光闪闪的黄金包边'),
  r('base', 'dragon', '龙纹', '盘着龙鳞纹的青铜底座'),
  r('base', 'nether', '冥火', '燃着幽绿冥火的黑铁底座'),
  r('base', 'bronze', '古铜', '暗沉的古铜，带一点铜绿'),
  r('base', 'jade', '翡翠', '碧绿翡翠雕成的底座'),
  r('base', 'obsidian', '黑曜石', '黑曜石底座，裂缝里透着暗红的光'),
  r('base', 'frost', '霜冻', '冰蓝的金属，边上结着霜花'),
  r('base', 'rune', '符文石', '青灰石座，一圈符文幽幽发亮'),
  // ---------- 玩家卡片边框 ----------
  r('frame', 'parchment', '羊皮纸', '默认的皮革与羊皮纸', true),
  r('frame', 'gilded', '烫金', '烫金双线边框'),
  r('frame', 'runic', '符文', '边上流转着发光的符文'),
  r('frame', 'crown', '王冠', '金边，顶上一顶小王冠'),
  r('frame', 'verdant', '藤蔓', '翠绿的藤蔓从角上长出来'),
  r('frame', 'frost', '冰晶', '冰蓝的边，四角结着霜花'),
  r('frame', 'flame', '炽焰', '暗红的边，火苗沿着底边跳动'),
  // ---------- 称号 ----------
  r('title', 'adventurer', '冒险者', '打完第一局的人'),
  r('title', 'dragonslayer', '屠龙者', '击败龙王的人'),
  r('title', 'giant_slayer', '以弱胜强', '靠一手好骰子打赢强敌'),
  r('title', 'unstoppable', '常胜将军', '一局里连赢 10 场战斗'),
  r('title', 'thousand_faces', '千面之人', '玩遍了所有角色'),
  r('title', 'chronicler', '阅尽沧桑', '在 5 种结局下都赢过'),
  r('title', 'collector', '护符收藏家', '一局里拿到 3 张护符'),
  r('title', 'toad_king', '蟾蜍之王', '变过蟾蜍还赢了'),
  r('title', 'undying', '不死之身', '被死神找上 3 次还活着'),
  r('title', 'wanderer', '四方游侠', '一局里走过 5 个区域'),
  r('title', 'veteran', '千战老兵', '累计击败 100 个敌人'),
  r('title', 'legend', '圣符传奇', '成就点数达到 1000'),
  r('title', 'duelist', '决斗者', '一局里击败其他角色 3 次'),
  r('title', 'flawless', '毫发无伤', '一条命都没丢就登上王冠'),
  r('title', 'swift', '疾风', '15 个回合内登上王冠'),
  r('title', 'mindlord', '心灵领主', '只靠灵能战斗赢下一局'),
  r('title', 'fatebreaker', '逆命者', '不花命运也能赢'),
  r('title', 'tycoon', '富甲一方', '同时带着 15 金币'),
  r('title', 'hero_of_all', '群英之首', '基础版角色个个都赢过'),
  r('title', 'delver', '地底行者', '击败了地下城的黑暗领主'),
  r('title', 'bounty_hunter', '赏金猎人', '领过 3 张通缉令的赏金'),
  r('title', 'eagle_bane', '鹰王克星', '击败了鹰王'),
  r('title', 'realm_ruler', '两界之主', '一局里击败鼠后和亡灵领主'),
  r('title', 'moonhowler', '月下狼', '变成过狼化者'),
  r('title', 'epic', '史诗编年者', '在 10 种结局下都赢过'),
  r('title', 'time_thief', '时间窃贼', '多拿过一个回合'),
  r('title', 'statue', '石像', '被美杜莎石化过'),
  r('title', 'ascetic', '两袖清风', '身无分文也能赢'),
  r('title', 'minimalist', '轻装旅人', '几乎空着手赢下一局'),
  r('title', 'weathervane', '墙头草', '一局里换遍三种阵营'),
  r('title', 'dynasty', '冒险世家', '打完 200 局'),
  r('title', 'archmage', '大法师', '累计施放 200 个法术'),
  r('title', 'arena_king', '竞技场之王', '累计击败其他角色 25 次'),
  r('title', 'warlock_hand', '术士的左右手', '累计完成 10 个术士任务'),
  r('title', 'mythic', '神话', '成就点数达到 2200'),
  // ---------- 角色替换立绘（立绘还在绘制中时自动用默认立绘） ----------
  portrait('warrior', 'scarred', 3, '伤痕累累、盔甲崩口的老兵'),
  portrait('warrior', 'gold', 6, '一身鎏金铠甲，剑上映着金光'),
  portrait('wizard', 'night', 3, '月夜城墙上召来雷暴'),
  portrait('elf', 'night', 3, '月下林间拉满长弓'),
  portrait('troll', 'scarred', 3, '满身战痕、断了一根獠牙'),
  portrait('prophetess', 'gold', 3, '金色神殿里预言之光大放'),
  portrait('assassin', 'night', 3, '雨夜屋顶，刀刃映着闪电'),
  portrait('thief', 'gold', 3, '抱着满怀金币从宝库溜走'),
  portrait('priest', 'gold', 3, '金色圣光里高举圣徽'),
  portrait('dwarf', 'scarred', 3, '胡子烧焦、斧刃崩口的老矮人'),
  portrait('sorceress', 'night', 3, '血月下的墓园里召来绿焰'),
  portrait('druid', 'night', 3, '萤火与月光里唤醒古树'),
  // ---------- 击杀特效 ----------
  r('kill', 'shatter', '碎裂', '敌人碎成几块、带着火星飞散', true),
  r('kill', 'ash', '焚成灰烬', '敌人烧成焦黑，化作灰烬飘散'),
  r('kill', 'ice', '冰冻碎裂', '敌人先冻成冰雕，再崩成冰晶'),
  r('kill', 'soul', '灵魂升天', '敌人的魂魄化作光，缓缓升起'),
  r('kill', 'thunder', '雷殛', '一道闪电劈下，敌人焦黑崩散'),
  r('kill', 'gold', '点石成金', '敌人变成金像，碎成一地金币'),
  r('kill', 'void', '虚空吞噬', '敌人被一个紫黑漩涡吸进去'),
  // ---------- 受击特效 ----------
  r('hit', 'sparks', '火花', '红光一闪、火花四溅', true),
  r('hit', 'blood', '血雾', '一团暗红血雾炸开'),
  r('hit', 'gold', '金光', '金色光环和金屑迸开'),
  r('hit', 'frost', '霜冻', '一层白霜罩住，冰屑四散'),
  r('hit', 'shadow', '暗影', '紫黑的影子爪痕撕过'),
  r('hit', 'thunder', '电光', '蓝白电弧在身上乱窜'),
  // ---------- 胜利特效 ----------
  r('finale', 'gold', '金色粒子', '金色光点缓缓升起', true),
  r('finale', 'fire', '火焰', '火星与烈焰从下方卷起'),
  r('finale', 'stars', '星辰', '星光闪烁、流星划过'),
  r('finale', 'dragon', '龙影', '巨龙的影子掠过，龙鳞金屑飘落'),
  r('finale', 'aurora', '极光', '夜空里拉开青绿和紫色的光幕'),
  r('finale', 'petals', '落英', '花瓣随风飘满整个画面'),
  r('finale', 'bloodmoon', '血月', '一轮血月升起，红雾翻涌'),
  // ---------- 头像框 ----------
  r('avframe', 'plain', '素圈', '一圈细细的铜边', true),
  r('avframe', 'laurel', '桂冠', '两枝金色月桂环抱'),
  r('avframe', 'gem', '宝石', '金环上镶着四颗宝石'),
  r('avframe', 'flame', '烈焰', '一圈跳动的火焰'),
  r('avframe', 'celestial', '星环', '缓缓转动的星辰光环'),
  r('avframe', 'rune', '符文环', '一圈发着青光的符文慢慢转动'),
  r('avframe', 'thorn', '荆棘', '带刺的黑荆棘缠了一圈'),
  r('avframe', 'moon', '月轮', '银白的新月托在头像下方'),
  r('avframe', 'frost', '冰晶', '六角冰晶围成一圈'),
  r('avframe', 'dragon', '龙环', '一条金龙首尾相衔'),
  // ---------- 名字颜色 ----------
  r('name', 'plain', '本色', '默认的羊皮纸色', true),
  r('name', 'gold', '金', '亮金色，深色描边'),
  r('name', 'blood', '血红', '暗红到鲜红，深色描边'),
  r('name', 'frost', '霜蓝', '冰蓝到雪白，深色描边'),
  r('name', 'aurora', '极光', '青绿紫三色渐变，深色描边'),
  r('name', 'violet', '紫晶', '淡紫到深紫，深色描边'),
  r('name', 'silver', '银', '亮银色，深色描边'),
  r('name', 'jade', '翡翠', '浅碧到深绿，深色描边'),
  r('name', 'ember', '余烬', '橙红到暗红，像烧着的炭'),
  // ---------- 落地特效（棋子落格时扬起的东西） ----------
  r('land', 'dust', '扬尘', '一圈尘土', true),
  r('land', 'gold', '金粉', '金色光点四溅'),
  r('land', 'frost', '霜花', '冰晶碎屑和一圈白霜'),
  r('land', 'feather', '鹰羽', '几片羽毛飘起又落下'),
  r('land', 'petals', '落英', '花瓣绕着棋子散开'),
  r('land', 'void', '虚空', '紫黑的涟漪往外荡开'),
  r('land', 'flame', '火星', '火星迸溅，地上留一圈焦痕'),
  r('land', 'thunder', '雷鸣', '落地时一道电光炸开'),
  // ---------- 桌面（public/art/ui/tables/<key>.webp，无缝平铺；胡桃木是手绘 SVG） ----------
  r('table', 'walnut', '胡桃木长桌', '深色木板拼成的老桌子', true),
  r('table', 'oak', '浅橡木', '亮色橡木板，木纹清楚'),
  r('table', 'felt', '墨绿呢绒', '牌桌上的绿呢子，绒面细密'),
  r('table', 'marble', '白色大理石', '带灰色纹路的大理石台面'),
  r('table', 'map', '古地图', '泛黄的羊皮纸大地图铺满桌面'),
  r('table', 'dragonhide', '龙皮', '暗红的龙鳞皮革'),
  // ---------- 行动光环（轮到你时棋子周围的光圈） ----------
  r('aura', 'seat', '座位色', '跟座位颜色一样的光圈', true),
  r('aura', 'gold', '金辉', '一圈金光'),
  r('aura', 'rune', '符文', '转动的青色符文虚线'),
  r('aura', 'flame', '烈焰', '跳动的橙红火光'),
  r('aura', 'frost', '寒霜', '冷白带蓝的光圈'),
  r('aura', 'void', '冥光', '幽紫的光，忽明忽暗'),
  r('aura', 'prism', '虹彩', '七彩光圈缓缓流转'),

  // =================== 商店专属（金冠币购买） ===================
  // 四套材质贯穿骰子 / 底座 / 边框 / 头像框 / 名字：蓝宝石、玫瑰金、珍珠、大理石
  s('common', 'dice', 'marble', '大理石', '白底灰纹的大理石，黑点'),
  s('rare', 'dice', 'sapphire', '蓝宝石', '深海蓝的宝石切面，银点闪光'),
  s('rare', 'dice', 'rosegold', '玫瑰金', '粉金色的金属，酒红点'),
  s('legendary', 'dice', 'pearl', '珍珠母贝', '虹彩流转的贝壳光泽，金点'),
  s('common', 'back', 'tide', '潮汐', '青碧的浪纹，中间一圈水光'),
  s('common', 'back', 'harvest', '丰收', '麦穗金的底子，四角缠着藤叶'),
  s('rare', 'back', 'twilight', '暮光', '紫蓝暮色里两道星轨'),
  s('legendary', 'back', 'ivory', '象牙浮雕', '象牙白的底子，烫金花角'),
  s('common', 'base', 'marble', '大理石', '白底灰纹的大理石底座'),
  s('rare', 'base', 'sapphire', '蓝宝石', '深蓝宝石镶的底座'),
  s('rare', 'base', 'rosegold', '玫瑰金', '粉金色的包边'),
  s('legendary', 'base', 'pearl', '珍珠', '一圈珍珠贝母，虹光流转'),
  s('rare', 'frame', 'sapphire', '蓝宝石', '深蓝的边，四角嵌着蓝宝石'),
  s('rare', 'frame', 'rosegold', '玫瑰金', '粉金双线边框'),
  s('legendary', 'frame', 'pearl', '珍珠', '珍珠白的边，光泽缓缓流过'),
  s('common', 'avframe', 'rosegold', '玫瑰金环', '一圈粉金细环'),
  s('rare', 'avframe', 'sapphire', '蓝宝石环', '四颗蓝宝石托着银环'),
  s('rare', 'avframe', 'pearl', '珍珠串', '一串珍珠绕成圈'),
  s('legendary', 'avframe', 'sun', '日冕', '金色光芒一圈圈向外转'),
  s('common', 'name', 'rosegold', '玫瑰金', '粉金色，深色描边'),
  s('common', 'name', 'sapphire', '蓝宝石', '亮蓝到深蓝，深色描边'),
  s('rare', 'name', 'pearl', '珠光', '珍珠白里泛着虹彩'),
  s('legendary', 'name', 'sunset', '晚霞', '金橙粉紫缓缓流动'),
  s('common', 'title', 'connoisseur', '鉴赏家', '在商店里挑过好东西的人'),
  s('rare', 'title', 'patron', '王国赞助人', '慷慨的金冠币大户'),
  s('legendary', 'title', 'magnate', '金冠巨贾', '金冠币堆成山的人'),
  s('rare', 'kill', 'petals', '落英缤纷', '敌人化作一阵花瓣飘散'),
  s('rare', 'kill', 'ink', '墨散', '敌人像泼墨一样晕开、消散'),
  s('legendary', 'kill', 'prism', '虹光碎裂', '敌人碎成七彩的光片'),
  s('common', 'hit', 'ink', '墨痕', '一道墨色划痕甩过'),
  s('rare', 'hit', 'petals', '花瓣', '粉色光晕里花瓣四散'),
  s('legendary', 'hit', 'prism', '虹光', '七彩光环一圈圈荡开'),
  s('rare', 'finale', 'sapphire', '蓝宝石', '深蓝夜色里冰蓝光点升起'),
  s('rare', 'finale', 'snow', '瑞雪', '雪花静静落满画面'),
  s('legendary', 'finale', 'rosegold', '玫瑰金雨', '粉金色的光屑从天而降'),
  s('common', 'land', 'snow', '雪片', '几片雪花扬起又落下'),
  s('rare', 'land', 'sapphire', '蓝晶', '冰蓝的晶屑四溅'),
  s('rare', 'land', 'rosegold', '玫瑰金屑', '粉金色光屑绕着棋子散开'),
  s('common', 'aura', 'tide', '潮汐', '青碧色的光，一涨一落'),
  s('rare', 'aura', 'rosegold', '玫瑰金', '一圈粉金光'),
  s('legendary', 'aura', 'sapphire', '蓝宝石', '深蓝光圈，边上闪着星点'),
  st('common', 'slate', '青石板', '凿平的青灰石板，接缝里有青苔'),
  st('rare', 'velvet', '酒红天鹅绒', '酒红色的天鹅绒，边上压着金线'),
  st('rare', 'ebony', '乌木镶金', '乌黑的木板，嵌着细细的金线花纹'),
  st('legendary', 'starry', '星图丝绸', '深蓝丝绸上绣满星座，微微发亮'),
  // 商店专属替换立绘（位图画好才上架）
  sp('minstrel', 'royal', '王宫宴会厅里为国王献唱'),
  sp('monk', 'frost', '雪山之巅的寺院里打坐'),
  sp('ghoul', 'night', '月黑风高的墓园里刨开新坟'),
  sp('elf', 'gold', '金秋林间，箭尖映着夕阳'),
  sp('wizard', 'frost', '冰封的高塔上召唤暴风雪'),
  sp('sorceress', 'royal', '王座厅里身披紫袍、手握权杖'),
  sp('troll', 'frost', '冰原上拖着冰柱大棒'),
  sp('thief', 'night', '月夜里翻过城墙的身影'),
  // 第二批：扩展角色每人两套（一套赢 3 局、一套商店），基础版补齐到两套（shared/portrait-variants.ts）
  ...VARIANTS2.map(([c, v, u, zh]) => (u === 'shop' ? sp(c, v, zh) : portrait(c, v, u, zh))),
  // 第三批：每个角色再加一套，用这个角色赢 6 局解锁
  ...VARIANTS3.map(([c, v, u, zh]) => (u === 'shop' ? sp(c, v, zh) : portrait(c, v, u, zh))),
];

export const REWARD: Record<string, RewardDef> = Object.fromEntries(REWARDS.map((x) => [x.id, x]));

/** 角色 → 它的替换立绘 */
export const PORTRAITS_OF: Record<string, RewardDef[]> = {};
for (const x of REWARDS) if (x.char) (PORTRAITS_OF[x.char] ??= []).push(x);

/**
 * 点数分档：累计成就点数到这些档位时解锁（总分 2525）。
 * 100 大约打完几局就到；300 要拿下一批银牌；600、1000 是第一批成就的一半和大部分；1600 过了六成；2200 要拿下差不多九成。
 */
export const POINT_TIERS: { points: number; rewards: string[] }[] = [
  { points: 100, rewards: ['dice:ebony', 'base:brass', 'table:oak'] },
  { points: 300, rewards: ['base:silver', 'frame:gilded', 'finale:stars', 'back:frost'] },
  { points: 600, rewards: ['dice:gold', 'base:gold', 'name:gold', 'avframe:gem', 'table:felt'] },
  { points: 1000, rewards: ['finale:dragon', 'title:legend', 'name:aurora'] },
  { points: 1600, rewards: ['dice:lava', 'land:flame'] },
  { points: 2200, rewards: ['title:mythic', 'land:thunder', 'aura:prism'] },
];

/**
 * 版图画风 → 重绘版图的风景候选 id（client/game/board-art.ts 的 SCENE_IDS）：A 午后暖光、B 晨雾冷调、C 初秋。
 * 晨雾是默认外观（游客也能用），另外两档靠成就解锁；原版扫描的“经典”不算奖励，是设置里的 prefs.boardStyle。
 */
export const BOARD_SCENE: Record<string, string> = { warm: 'scene-a', mist: 'scene-b', autumn: 'scene-c' };

/** 实际用哪张风景：没解锁（或不认识）的画风一律退回晨雾。unlocked 不传 = 只认默认外观（游客） */
export function boardSceneOf(key: string | undefined, unlocked?: { has(id: string): boolean }): string {
  const ok = !!key && !!BOARD_SCENE[key] && (REWARD[`board:${key}`]?.base || !!unlocked?.has(`board:${key}`));
  return BOARD_SCENE[ok ? key! : DEFAULT_EQUIP.board];
}

/** 一件奖励怎么拿：默认 / 某个成就 / 点数档位 / 用某个角色赢几局 */
export type RewardSource = { kind: 'base' } | { kind: 'ach'; ach: string } | { kind: 'points'; points: number } | { kind: 'charwins'; char: string; wins: number } | { kind: 'shop'; tier: ShopTier };

const SOURCE: Record<string, RewardSource> = {};
for (const x of REWARDS) {
  if (x.base) SOURCE[x.id] = { kind: 'base' };
  if (x.shop) SOURCE[x.id] = { kind: 'shop', tier: x.shop };
  else if (x.char) SOURCE[x.id] = { kind: 'charwins', char: x.char, wins: x.wins! };
}

/** 商店里卖的（商店专属款） */
export const SHOP_ITEMS: RewardDef[] = REWARDS.filter((x) => x.shop);
for (const a of ACHIEVEMENTS) for (const id of a.reward ?? []) SOURCE[id] ??= { kind: 'ach', ach: a.id };
for (const t of POINT_TIERS) for (const id of t.rewards) SOURCE[id] ??= { kind: 'points', points: t.points };

export const sourceOf = (id: string): RewardSource | undefined => SOURCE[id];

/** 获得条件的文字（宝库里未解锁时显示）。隐藏成就没解锁前不透露名字 */
export function sourceText(id: string, unlockedAch?: (achId: string) => boolean): string {
  const s = SOURCE[id];
  if (!s) return '';
  if (s.kind === 'base') return '默认外观';
  if (s.kind === 'points') return `成就点数达到 ${s.points}`;
  if (s.kind === 'charwins') return `用${CHARACTER[s.char]?.name ?? s.char}赢下 ${s.wins} 局`;
  if (s.kind === 'shop') return `商店 · ${TIER_PRICE[s.tier]} ${COIN_NAME}`;
  const a = ACH[s.ach];
  if (a?.hidden && !unlockedAch?.(a.id)) return '解锁一个隐藏成就';
  return `解锁【${a?.name ?? s.ach}】`;
}

/** 按已解锁的成就、计数（charwin:<角色>）和商店里买下的（owned）算出已解锁的奖励（含默认外观）。服务端以这个为准 */
export function unlockedRewards(achIds: Iterable<string>, totals: Partial<Record<string, number>> = {}, owned: Iterable<string> = []): Set<string> {
  const ids = [...achIds].filter((id) => ACH[id]);
  const out = new Set<string>(REWARDS.filter((x) => x.base).map((x) => x.id));
  for (const id of ids) for (const rw of ACH[id].reward ?? []) if (REWARD[rw]) out.add(rw);
  const pts = pointsOf(ids);
  for (const t of POINT_TIERS) if (pts >= t.points) for (const rw of t.rewards) out.add(rw);
  for (const x of REWARDS) if (x.char && !x.shop && (totals[charWinKey(x.char)] ?? 0) >= x.wins!) out.add(x.id);
  for (const id of owned) if (REWARD[id]?.shop) out.add(id);
  return out;
}

// ---------------------------------------------------------------------------
// 装备
// ---------------------------------------------------------------------------

/**
 * 每类单件外观存奖励的 key（称号可以不戴：空串）；
 * art：角色 id → 立绘变体（没有就用默认立绘）；
 * avatar：账号头像，'' = 默认（名字首字），'char:<角色>' = 玩过的角色立绘，'portrait:<key>' = 解锁的替换立绘。
 */
export type Equip = Record<SlotKind, string> & { art: Record<string, string>; avatar: string };

export const DEFAULT_EQUIP: Equip = {
  dice: 'ivory', board: 'mist', back: 'classic', base: 'wood', frame: 'parchment', title: '', kill: 'shatter', hit: 'sparks', finale: 'gold', avframe: 'plain', name: 'plain', land: 'dust', aura: 'seat', table: 'walnut',
  art: {}, avatar: '',
};

/** 判断能装备什么：已解锁的奖励、玩过的角色（头像能选的立绘） */
export interface EquipCtx {
  unlocked: Set<string>;
  played: Set<string>;
}

/** 头像是否可选 */
function avatarOk(v: string, ctx: EquipCtx): boolean {
  if (v === '') return true;
  const [k, id] = v.split(':');
  if (k === 'char') return !!CHARACTER[id] && ctx.played.has(id);
  if (k === 'portrait') return ctx.unlocked.has(`portrait:${id}`);
  return false;
}

/** 读出来的东西不可信：不认识或没解锁的换回默认 */
export function normalizeEquip(raw: unknown, ctx: EquipCtx): Equip {
  const e: Equip = { ...DEFAULT_EQUIP, art: {} };
  if (!raw || typeof raw !== 'object') return e;
  const o = raw as Record<string, unknown>;
  for (const k of SLOT_KINDS) {
    const v = o[k];
    if (typeof v !== 'string') continue;
    if (k === 'title' && v === '') e.title = '';
    else if (REWARD[`${k}:${v}`] && ctx.unlocked.has(`${k}:${v}`)) e[k] = v;
  }
  if (o.art && typeof o.art === 'object') {
    for (const [c, v] of Object.entries(o.art as Record<string, unknown>)) {
      if (typeof v === 'string' && REWARD[`portrait:${c}_${v}`]?.char === c && ctx.unlocked.has(`portrait:${c}_${v}`)) e.art[c] = v;
    }
  }
  if (typeof o.avatar === 'string' && avatarOk(o.avatar, ctx)) e.avatar = o.avatar;
  return e;
}

/**
 * 校验一次装备修改（PUT /api/cosmetics 的请求体，可以只带要改的几类；art 只带要改的角色，值为空串表示换回默认立绘）。
 * 不认识的字段忽略；不认识或没解锁的返回错误文字。
 */
export function applyEquip(cur: Equip, raw: unknown, ctx: EquipCtx): Equip | string {
  if (!raw || typeof raw !== 'object') return '格式不对';
  const o = raw as Record<string, unknown>;
  const next: Equip = { ...cur, art: { ...cur.art } };
  for (const k of SLOT_KINDS) {
    if (!(k in o)) continue;
    const v = o[k];
    if (typeof v !== 'string') return '格式不对';
    if (k === 'title' && v === '') {
      next.title = '';
      continue;
    }
    const def = REWARD[`${k}:${v}`];
    if (!def) return '没有这件奖励';
    if (!ctx.unlocked.has(def.id)) return `还没解锁【${def.name}】：${sourceText(def.id)}`;
    next[k] = v;
  }
  if ('art' in o) {
    if (!o.art || typeof o.art !== 'object') return '格式不对';
    for (const [c, v] of Object.entries(o.art as Record<string, unknown>)) {
      if (typeof v !== 'string' || !CHARACTER[c]) return '格式不对';
      if (v === '') {
        delete next.art[c];
        continue;
      }
      const def = REWARD[`portrait:${c}_${v}`];
      if (!def || def.char !== c) return '没有这张立绘';
      if (!ctx.unlocked.has(def.id)) return `还没解锁【${def.name}】：${sourceText(def.id)}`;
      next.art[c] = v;
    }
  }
  if ('avatar' in o) {
    if (typeof o.avatar !== 'string') return '格式不对';
    if (!avatarOk(o.avatar, ctx)) return o.avatar.startsWith('char:') ? '还没玩过这个角色，不能当头像' : `还没解锁这张立绘`;
    next.avatar = o.avatar;
  }
  return next;
}

/**
 * 座位外观：在线时随房间（和大厅的房主信息）发给所有人的那部分——称号、边框、底座、角色立绘、头像、头像框、名字颜色、落地特效、行动光环。
 * 骰子、卡背、击杀 / 受击、胜利特效只影响自己看到的画面，不发。只带非默认的项。
 * 单机和在线、自己和别人都按这一份显示（cosmetics/store.ts 的 lookOf）。
 */
export interface SeatLook {
  title?: string;
  frame?: string;
  base?: string;
  art?: Record<string, string>;
  avatar?: string;
  avframe?: string;
  name?: string;
  land?: string;
  aura?: string;
}

/** 座位外观里的单件（除了称号、立绘、头像）：非默认才发 */
const LOOK_SLOTS = ['frame', 'base', 'avframe', 'name', 'land', 'aura'] as const;

export function publicLook(e: Equip): SeatLook {
  const out: SeatLook = {};
  if (e.title) out.title = e.title;
  for (const k of LOOK_SLOTS) if (e[k] !== DEFAULT_EQUIP[k]) out[k] = e[k];
  if (Object.keys(e.art).length) out.art = { ...e.art };
  if (e.avatar) out.avatar = e.avatar;
  return out;
}

/** 收到的座位外观也不可信（转了一手）：只留认识的 */
export function cleanLook(raw: unknown): SeatLook | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const o = raw as Record<string, unknown>;
  const out: SeatLook = {};
  for (const k of ['title', ...LOOK_SLOTS] as const) if (typeof o[k] === 'string' && REWARD[`${k}:${o[k]}`]) out[k] = o[k] as string;
  if (o.art && typeof o.art === 'object') {
    const art = Object.fromEntries(Object.entries(o.art as Record<string, unknown>).filter(([c, v]) => typeof v === 'string' && REWARD[`portrait:${c}_${v}`]?.char === c)) as Record<string, string>;
    if (Object.keys(art).length) out.art = art;
  }
  if (typeof o.avatar === 'string' && /^(char:[a-z0-9_]+|portrait:[a-z0-9_]+)$/.test(o.avatar)) {
    const [k, id] = o.avatar.split(':');
    if ((k === 'char' && CHARACTER[id]) || (k === 'portrait' && REWARD[`portrait:${id}`])) out.avatar = o.avatar;
  }
  return Object.keys(out).length ? out : undefined;
}

/** 称号的显示文字 */
export const titleText = (key?: string) => (key ? REWARD[`title:${key}`]?.name ?? '' : '');

/** GET /api/cosmetics 的返回 */
export interface CosmeticsMine {
  equip: Equip;
  /** 已解锁的奖励 id（含默认外观） */
  unlocked: string[];
  /** 成就点数 */
  points: number;
  /** 玩过的角色（头像可选） */
  played: string[];
  /** 按角色的胜场（角色替换立绘的进度） */
  charWins: Record<string, number>;
  /** 解锁时间（奖励 id → 毫秒时间戳）；默认外观、算不出时间的没有 */
  since?: Record<string, number>;
}
