// 设置 → 特效：总强度 + 各分项（开关 + 强度）
import { VFX_KEYS, fxPrefs, resetFx, setFx, type VfxKey } from '../fxlevel';
import { FxRow, Row, Sec, Slider, Toggle } from './controls';
import { prefs, setPrefs } from '../store';
import { AUTO_SCALE, autoFxOn, autoFxStep, setAutoFxStep } from '../autofx';

export function VfxTab() {
  const p = fxPrefs();
  const keys = Object.keys(VFX_KEYS) as VfxKey[];
  return (
    <>
      <Sec title="总强度">
        <Row label="特效总强度" hint="版图上的粒子、光影、法术光效等，乘在下面每一项上。电脑吃力时先调低这里">
          <Slider label="特效总强度" value={p.vfx} set={(v) => setFx({ vfx: v })} />
        </Row>
        <Row label="卡顿时自动降档" hint={autoFxOn() && autoFxStep.value
          ? <>画面持续卡顿，特效已自动降到 {Math.round(AUTO_SCALE[autoFxStep.value] * 100)}%（不改上面的设置）。<button type="button" class="st-btn" onClick={() => setAutoFxStep(0)}>恢复</button></>
          : '对局里帧率持续偏低时，自动把特效强度降一档（最多降到三成），不改上面的设置'}>
          <Toggle label="卡顿时自动降档" on={prefs.value.autoFx !== false} set={(v) => { setPrefs({ autoFx: v ? undefined : false }); if (!v) setAutoFxStep(0); }} />
        </Row>
      </Sec>
      <Sec title="分项">
        {keys.map((k) => <FxRow k={k} label={VFX_KEYS[k]} />)}
      </Sec>
    </>
  );
}

export const resetVfx = () => resetFx('vfx');
