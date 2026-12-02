// 设置 → 声音：主音量、音乐、音效、环境音，以及按区域切换音乐。调音量时播一个示范音
import { DEFAULT_AUDIO, audioPrefs, previewSound, setAudioPrefs, type AudioPrefs } from '../audio';
import { Row, Sec, Slider, Toggle } from './controls';

type Ch = { on?: keyof AudioPrefs; vol: keyof AudioPrefs; label: string; hint: string; kind: 'master' | 'music' | 'sfx' | 'ambient' };
const CHANNELS: Ch[] = [
  { vol: 'masterVol', label: '主音量', hint: '乘在音乐、音效和环境音上', kind: 'master' },
  { on: 'music', vol: 'musicVol', label: '音乐', hint: '程序合成的中世纪背景音乐', kind: 'music' },
  { on: 'sfx', vol: 'sfxVol', label: '音效', hint: '掷骰、翻牌、战斗、法术……', kind: 'sfx' },
  { on: 'ambient', vol: 'ambientVol', label: '环境音', hint: '风声、虫鸣、水滴、城里的人声，跟着正在行动的角色所在区域换', kind: 'ambient' },
];

export function SoundTab() {
  const a = audioPrefs.value;
  return (
    <>
      <Sec title="音量">
        {CHANNELS.map((c) => {
          const on = c.on ? (a[c.on] as boolean) : true;
          return (
            <Row label={c.label} hint={c.hint} dim={!on}>
              {c.on && <Toggle label={c.label} on={on} set={(v) => { setAudioPrefs({ [c.on!]: v }); if (v) previewSound(c.kind); }} />}
              <Slider label={`${c.label}音量`} value={a[c.vol] as number} disabled={!on} set={(v) => { setAudioPrefs({ [c.vol]: v }); previewSound(c.kind); }} />
            </Row>
          );
        })}
      </Sec>
      <Sec title="音乐">
        <Row label="按区域切换音乐" hint="外域、中域、内域、王冠、地下城、城市……各有一首；关掉后对局里一直放外域的曲子">
          <Toggle label="按区域切换音乐" on={a.regional} set={(v) => setAudioPrefs({ regional: v })} />
        </Row>
      </Sec>
    </>
  );
}

export const resetSound = () => setAudioPrefs({ ...DEFAULT_AUDIO });
