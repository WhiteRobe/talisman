// 设置 → 特效：总强度 + 各分项（开关 + 强度）
import { VFX_KEYS, fxPrefs, resetFx, setFx, type VfxKey } from '../fxlevel';
import { FxRow, Row, Sec, Slider } from './controls';

export function VfxTab() {
  const p = fxPrefs();
  const keys = Object.keys(VFX_KEYS) as VfxKey[];
  return (
    <>
      <Sec title="总强度">
        <Row label="特效总强度" hint="版图上的粒子、光影、法术光效等，乘在下面每一项上。电脑吃力时先调低这里">
          <Slider label="特效总强度" value={p.vfx} set={(v) => setFx({ vfx: v })} />
        </Row>
      </Sec>
      <Sec title="分项">
        {keys.map((k) => <FxRow k={k} label={VFX_KEYS[k]} />)}
      </Sec>
    </>
  );
}

export const resetVfx = () => resetFx('vfx');
