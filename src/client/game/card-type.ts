// 卡面类型栏的文字（纯数据，测试和卡面组件共用）
import { CARD } from '../../data';

export const TYPE_ZH: Record<string, string> = {
  event: '事件', enemy: '敌人', stranger: '怪客', object: '物品', magic: '魔法物品', follower: '随从', place: '地点', spell: '法术', denizen: '居民',
};
export const SUB_ZH: Record<string, string> = { animal: '动物', dragon: '龙', monster: '怪物', spirit: '灵体', cultist: '邪教徒', construct: '构装体', elemental: '元素', law: '执法者', fae: '妖精', norn: '诺伦', demon: '恶魔', undead: '亡灵', outlaw: '亡命徒', weapon: '武器', armour: '护甲' };

export function typeLine(id: string) {
  const d = CARD[id];
  if (!d) return '';
  return TYPE_ZH[d.type] + (d.sub ? ' · ' + SUB_ZH[d.sub] : '');
}
