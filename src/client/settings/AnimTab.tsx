// 设置 → 动画：总强度 + 各分项（开关 + 强度）；战斗动画是“电影 / 标准 / 简洁 / 关”四档
import { ANIM_KEYS, FIGHT_TIERS, FIGHT_TIER_MIN, fightTier, fxPrefs, resetFx, setFightTier, setFx, type AnimKey } from '../fxlevel';
import { prefs } from '../store';
import { FxRow, Row, Sec, Seg, Slider } from './controls';
import { previewDice, previewFight, previewShake } from './Preview';
import { setSpeed } from './state';

const TIER_HINT: Record<string, string> = {
  cinema: '完整演出：立绘冲撞、3D 骰子、受击震屏、击杀碎裂燃尽',
  standard: '缩短到约 3/4 的时长，入场不冲撞、火花减半、击杀只淡出',
  simple: '不演出，只并排亮出两边的点数和胜负',
  off: '不播战斗动画，结果只看日志',
};

export function AnimTab() {
  const p = fxPrefs();
  const off = !prefs.value.speed;
  const keys = Object.keys(ANIM_KEYS) as AnimKey[];
  return (
    <>
      {off && (
        <div class="st-note">倍速为“无动画”：现在所有动画都不播放。<button type="button" class="st-btn" onClick={() => setSpeed(0)}>恢复 ×1</button></div>
      )}
      <Sec title="总强度">
        <Row label="动画总强度" hint="乘在下面每一项上。倍速管快慢，这里管有没有、多夸张">
          <Slider label="动画总强度" value={p.anim} set={(v) => setFx({ anim: v })} />
        </Row>
      </Sec>
      <Sec title="分项">
        {keys.map((k) => k === 'fight'
          ? (
            <Row label={ANIM_KEYS.fight} hint={TIER_HINT[fightTier()]}>
              {/* 实际强度 = 分项 × 总强度：总强度太低时够不着的档位禁用 */}
              <Seg label="战斗动画" value={fightTier()} list={FIGHT_TIERS.map(([t, name]) => {
                const reach = p.anim >= FIGHT_TIER_MIN[t];
                return [t, name, reach ? TIER_HINT[t] : `动画总强度至少 ${Math.round(FIGHT_TIER_MIN[t] * 100)}% 才能选这一档`, !reach];
              })} set={(t) => { setFightTier(t); previewFight(); }} />
              <button type="button" class="chip small set-try" onClick={previewFight}>试播战斗动画</button>
            </Row>
          )
          : <FxRow k={k} label={ANIM_KEYS[k]} onChange={k === 'dice' ? () => previewDice() : k === 'shake' ? previewShake : undefined} />)}
      </Sec>
    </>
  );
}

export const resetAnim = () => resetFx('anim');

