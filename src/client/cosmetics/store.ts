import { uiArtIf } from '../ui-art';
// 成就奖励（外观）的客户端状态：自己账号的装备、对局里各座位的外观。
// 没登录 / 游客：全部默认外观。登录正式账号后拉一次 GET /api/cosmetics；装备改动走 PUT（服务端校验只能装备已解锁的）。
import { computed, effect, signal } from '@preact/signals';
import { BOARD_SCENE, DEFAULT_EQUIP, REWARD, boardSceneOf, publicLook, sourceText, type CosmeticsMine, type Equip, type RewardKind, type SeatLook } from '../../shared/rewards';
import { api } from '../api';
import { achAccount, achMine } from '../achievements/store';
import { prefs, setPrefs, toast } from '../store';
import { charArtV } from '../art';

/** 自己账号的装备与已解锁的奖励（服务端为准）；没登录 / 游客 / 还没拉到时为 null */
export const cosMine = signal<CosmeticsMine | null>(null);

/** 自己当前的外观：没登录正式账号时全部默认 */
export const myEquip = computed<Equip>(() => (achAccount.value && cosMine.value ? cosMine.value.equip : DEFAULT_EQUIP));

/** 已解锁的奖励 id（含默认外观）；没登录 / 游客 / 还没拉到时只有默认外观 */
export const myUnlocked = computed<Set<string>>(() => new Set(achAccount.value && cosMine.value ? cosMine.value.unlocked : []));

/** 重绘版图用哪张风景（scene-a|b|c）：装备的版图画风，没解锁的退回晨雾 B */
export const myBoardScene = computed<string>(() => boardSceneOf(myEquip.value.board, myUnlocked.value));

/** 设置和宝库里的版图风格：经典（原版扫描，始终可选）+ 三档版图画风（成就奖励） */
export type BoardStyleKey = 'classic' | 'mist' | 'warm' | 'autumn';
export const BOARD_STYLES: { key: BoardStyleKey; icon: string; name: string }[] = [
  { key: 'classic', icon: '📜', name: '经典' },
  { key: 'mist', icon: '🌫️', name: REWARD['board:mist'].name },
  { key: 'warm', icon: '☀️', name: REWARD['board:warm'].name },
  { key: 'autumn', icon: '🍂', name: REWARD['board:autumn'].name },
];

/** 这档版图风格能不能选（经典和晨雾人人可选） */
export const boardStyleOpen = (k: BoardStyleKey) => k === 'classic' || !!REWARD[`board:${k}`]?.base || myUnlocked.value.has(`board:${k}`);

/** 没解锁时的获得条件（悬停提示） */
export function boardStyleLock(k: BoardStyleKey): string {
  const t = sourceText(`board:${k}`, (id) => !!achMine.value?.unlocks[id]);
  return achAccount.value ? t : `登录正式账号后${t}`;
}

/** 当前的版图风格：经典，或装备着的画风（没解锁的算晨雾） */
export const myBoardStyle = computed<BoardStyleKey>(() => {
  if (prefs.value.boardStyle === 'classic') return 'classic';
  const k = myEquip.value.board;
  return boardStyleOpen(k as BoardStyleKey) && k in BOARD_SCENE ? (k as BoardStyleKey) : 'mist';
});

/** 选一档版图风格：经典只改本地设置；画风先装备（登录账号时存到服务端）再切到重绘 */
export async function pickBoardStyle(k: BoardStyleKey): Promise<boolean> {
  if (k === 'classic') {
    setPrefs({ boardStyle: 'classic' });
    return true;
  }
  if (!boardStyleOpen(k)) {
    toast(`🔒 ${boardStyleLock(k)}`);
    return false;
  }
  if (achAccount.value && cosMine.value && cosMine.value.equip.board !== k && !(await equipReward('board', k))) return false;
  setPrefs({ boardStyle: 'redrawn' });
  return true;
}

let loading: Promise<void> | null = null;

export function loadCosmetics(): Promise<void> {
  if (!achAccount.value) return Promise.resolve();
  const id = achAccount.value.id;
  loading ??= api.cosmetics().then((c) => {
    if (achAccount.value?.id === id) cosMine.value = c;
  }).catch(() => {}).finally(() => (loading = null));
  return loading;
}

/**
 * 装备一件奖励：单件外观传类别和 key（称号传空串表示不戴）；角色立绘传 'portrait' 和 '<角色>_<变体>'（或 '<角色>_' 换回默认）；
 * 头像传 'avatar' 和 'char:<角色>' / 'portrait:<key>' / ''。先在界面上换上，服务端拒绝再换回来
 */
export async function equipReward(kind: RewardKind | 'avatar', key: string): Promise<boolean> {
  const cur = cosMine.value;
  if (!achAccount.value || !cur) return false;
  let patch: Partial<Equip>;
  let next: Equip;
  if (kind === 'portrait') {
    const i = key.lastIndexOf('_');
    const char = key.slice(0, i), v = key.slice(i + 1);
    patch = { art: { [char]: v } };
    const art = { ...cur.equip.art };
    if (v) art[char] = v;
    else delete art[char];
    next = { ...cur.equip, art };
  } else {
    patch = { [kind]: key };
    next = { ...cur.equip, [kind]: key };
  }
  cosMine.value = { ...cur, equip: next };
  try {
    cosMine.value = await api.saveCosmetics(patch);
    return true;
  } catch (e) {
    cosMine.value = cur;
    toast(`没装备上：${(e as Error).message}`);
    return false;
  }
}

/**
 * 对局里各座位的外观（称号、边框、底座）：
 *   mine：这台设备上“自己”的座位（单机是第一个真人座位，在线是自己的座位），用自己最新的装备；
 *   looks：其他座位（在线时由服务端随房间信息发来）。
 * 会话开始时设置，结束时清空。
 */
export const seatLooks = signal<{ mine: number[]; looks: (SeatLook | undefined)[] }>({ mine: [], looks: [] });

export function lookOf(seat: number): SeatLook {
  const s = seatLooks.value;
  if (s.mine.includes(seat)) return publicLook(myEquip.value);
  return s.looks[seat] ?? {};
}

export const isMySeat = (seat: number | null | undefined) => seat != null && seatLooks.value.mine.includes(seat);

/** 某个座位的角色立绘（带这位玩家选的替换立绘） */
export const seatCharArt = (seat: number, char: string, thumb = false) => charArtV(char, lookOf(seat).art?.[char], thumb);
/** 自己选的替换立绘（选角、图鉴里本人看到的角色卡） */
/** 桌面材质的位图（胡桃木或还没画好时为 null，用手绘木纹） */
export const myTableTex = computed<string | null>(() => (myEquip.value.table && myEquip.value.table !== 'walnut' ? uiArtIf('tables', myEquip.value.table) : null));
export const myCharArt = (char: string, thumb = false) => charArtV(char, myEquip.value.art[char], thumb);

/** 登录 / 换账号时重新拉取；退出登录时清空。成就有新解锁、计数变了时再拉一次，宝库里马上能看到新奖励 */
export function initCosmetics() {
  let last: string | null = null;
  let lastN = '';
  effect(() => {
    const id = achAccount.value?.id ?? null;
    // 成就或计数（按角色的胜场）有变化：解锁的奖励可能变了
    const n = achMine.value ? `${Object.keys(achMine.value.unlocks).length}|${JSON.stringify(achMine.value.totals)}` : '';
    if (id !== last) {
      last = id;
      lastN = n;
      cosMine.value = null;
      if (id) void loadCosmetics();
      return;
    }
    if (id && n !== lastN) {
      lastN = n;
      void loadCosmetics();
    }
  });
}
