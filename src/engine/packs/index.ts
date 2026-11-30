// 载入所有扩展包（注册到 registry）。基础版不需要注册。
import './reaper';
import './dungeon';
import './frostmarch';
import './city';
import './highland';
import './woodland';
import './sacred_pool';
import './blood_moon';
import './firelands';
import './harbinger';
import './dragon';
import './nether_realm';
import './deep_realms';
import './cataclysm';
import { CARDS } from '../../data';
import { REG } from '../registry';
import { kindOf } from '../stats';

// 重印牌（_r / _d / _c / _h、高地冒险牌堆的 _adv 复本）沿用原牌登记的效果
for (const c of CARDS) {
  const k = kindOf(c.id);
  if (k === c.id) continue;
  for (const map of [REG.event, REG.stranger, REG.place, REG.enemy, REG.onGain, REG.onDraw, REG.spell] as Record<string, unknown>[]) {
    if (map[c.id] === undefined && map[k] !== undefined) map[c.id] = map[k];
  }
}
