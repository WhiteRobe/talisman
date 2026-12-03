// 界面素材清单（scripts/artgen/ui-assets.json）与代码里的手绘 SVG 一一对应：每个位图条目都有 SVG 兜底，每个 SVG 都有位图提示词
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ICON_NAMES, TOKEN_NAMES, iconSvg, optIconName, TAG_ICON_NAME, TYPE_ICON_NAME } from '../src/client/icons';
import { BACKS, backSvg } from '../src/client/game/CardBack';
import { FIGURE_IDS, PILE_KEYS, figuresOf, pileOf, spaceOccupants, tokenSlot } from '../src/client/game/pieces';
import type { GameView } from '../src/engine/view';
import { CHARACTERS } from '../src/data';

const m = JSON.parse(readFileSync('scripts/artgen/ui-assets.json', 'utf8')) as { kinds: Record<string, { aspect: string; width: number; alpha: boolean }>; items: { kind: string; id: string; prompt: string }[] };
const ids = (k: string) => m.items.filter((x) => x.kind === k).map((x) => x.id).sort();

describe('ui-assets.json', () => {
  it('条目唯一、类别都有规格', () => {
    const keys = m.items.map((x) => `${x.kind}/${x.id}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const it of m.items) {
      expect(m.kinds[it.kind], it.kind).toBeTruthy();
      expect(it.prompt.length).toBeGreaterThan(10);
    }
  });
  it('图标、标记物与 SVG 一一对应', () => {
    expect(ids('icons')).toEqual([...ICON_NAMES].sort());
    expect(ids('tokens')).toEqual([...TOKEN_NAMES].sort());
  });
  it('主要卡背都有提示词', () => expect(ids('backs')).toEqual(Object.keys(BACKS).sort()));
  it('每个角色都有立牌提示词', () => {
    for (const c of CHARACTERS) expect(ids('standees'), c.id).toContain(c.id);
  });
});

describe('手绘 SVG', () => {
  it('每个图标都能生成独立 SVG，用到的渐变都有定义', () => {
    for (const n of [...ICON_NAMES, ...TOKEN_NAMES]) {
      const s = iconSvg(n)!;
      for (const [, id] of s.matchAll(/url\(#([\w-]+)\)/g)) expect(s, `${n} 缺 #${id}`).toContain(`id="${id}"`);
    }
    for (const d of Object.keys(BACKS)) {
      const s = backSvg(d);
      for (const [, id] of s.matchAll(/url\(#([\w-]+)\)/g)) expect(s, `${d} 缺 #${id}`).toContain(`id="${id}"`);
    }
  });
  it('概念映射只指向存在的图标', () => {
    const all = new Set(ICON_NAMES);
    for (const v of [...Object.values(TAG_ICON_NAME), ...Object.values(TYPE_ICON_NAME)]) expect(all.has(v), v).toBe(true);
    for (const t of ['重掷', '掷骰移动', '施放法术', '攻击', '回避', '拿走', '购买', '出售', '丢弃', '祈祷', '治疗', '不了', '随便']) expect(all.has(optIconName(t, false, 'choice')), t).toBe(true);
  });
});

describe('牌堆与立牌', () => {
  it('牌堆归属', () => {
    expect(pileOf('varthrax')).toBe('dragon');
    expect(pileOf('ctalisman')).toBe('talisman');
    expect(pileOf('armoury')).toBe(null);
    for (const k of PILE_KEYS) expect(pileOf(k)).toBe(k);
  });
  it('同格最多 6 个棋子互不重叠', () => {
    for (const standee of [true, false]) for (let n = 1; n <= 6; n++) {
      const pts = Array.from({ length: n }, (_, k) => tokenSlot(n, k, standee));
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
        const dx = Math.abs(pts[a].ox - pts[b].ox), dy = Math.abs(pts[a].oy - pts[b].oy);
        expect(dx > 60 || dy > 60, `${standee ? '立牌' : '圆形'} n=${n} ${a}/${b}`).toBe(true);
      }
    }
  });
  it('人偶都有立牌提示词', () => {
    for (const id of FIGURE_IDS) expect(ids('standees')).toContain(`fig_${id}`);
  });
  it('人偶和角色一起排位：角色按座位号在前、人偶在后，不在当前版图的跳过', () => {
    const view = {
      players: [{ seat: 1, space: 'o5', char: 'elf', out: false }, { seat: 0, space: 'o5', char: 'warrior', out: false }, { seat: 2, space: 'o9', char: 'wizard', out: true }],
      reaper: 'o5', ext: { werewolf: 'o9', harbinger: 'd3' },
    } as unknown as GameView;
    expect(figuresOf(view)).toEqual([{ id: 'reaper', space: 'o5' }, { id: 'werewolf', space: 'o9' }, { id: 'harbinger', space: 'd3' }]);
    const occ = spaceOccupants(view, { o5: 1, o9: 1 });
    expect(occ.get('o5')).toEqual([{ seat: 0 }, { seat: 1 }, { fig: 'reaper' }]);
    // 阵亡的角色不占位；先驱者在别的版图上
    expect(occ.get('o9')).toEqual([{ fig: 'werewolf' }]);
    expect(occ.has('d3')).toBe(false);
  });
});
