// 版图重绘第二轮：龙之塔（塔顶俯视图）与主版图覆盖区（龙之国度 / 大灾变）的清单、几何与渲染方案
import { describe, expect, it } from 'vitest';
import { buildBoardManifest } from '../scripts/artgen/board-manifest';
import { pctOnWindow, toStrip } from '../scripts/artgen/board-strip';
import { SCENE_IDS, SCENE_PLACEHOLDER, redrawPlan } from '../src/client/game/board-art';
import { CATACLYSM_RENAMED, MAIN_CENTER_RECT, MAIN_CONTENT, MAIN_INNER, OVERLAY_SPOT, OVERLAY_SPOTS, activeOverlays, overlayArtId, overlayCellRects, overlaySpace } from '../src/client/game/board-overlay';
import { CHALLENGE_TOWER_RECTS, TOWER_H, TOWER_RECTS, TOWER_W } from '../src/client/game/tower-layout';
import { RECTS as MAIN_RECTS } from '../src/client/game/layout';
import { DRAGON_REALM_SPACES } from '../src/data';

type Rect = [number, number, number, number];
const m = buildBoardManifest();
const inside = (r: Rect, o: Rect) => r[0] >= o[0] && r[1] >= o[1] && r[2] <= o[2] && r[3] <= o[3];

describe('龙之塔：塔顶俯视图', () => {
  const towerItems = m.items.filter((x) => x.board === 'tower');
  it('清单：三档画风各一张，4:3 画布居中放下 1500 × 1240，两张参考图（示意图 + 高度图）', () => {
    expect(towerItems.map((x) => x.id)).toEqual([...SCENE_IDS]);
    expect(m.tower.canvas).toEqual({ w: 1653, h: 1240, x: 77, y: 0, aspect: '4:3' });
    expect([m.tower.w, m.tower.h]).toEqual([TOWER_W, TOWER_H]);
    for (const it of towerItems) {
      expect(it.kind).toBe('single');
      expect(it.aspect).toBe('4:3');
      expect(it.ref).toEqual(['art-src/board-ref/tower/scene-layout.png', 'art-src/board-ref/tower/scene-height.png']);
      expect(it.prompt).toMatch(/straight-down aerial view/);
      expect(it.prompt).toMatch(/No text anywhere/);
      expect(it.refNote).toMatch(/Colour legend: .*\. /);
    }
    expect(new Set(towerItems.map((x) => x.prompt)).size).toBe(3);
  });
  it('示意图：16 格按螺旋顺序（塔底 → 塔顶），阶梯 / 塔层交替，塔心是螺旋里空出来的 (2, 2)', () => {
    const t = m.tower;
    expect(t.cells.map((c) => c.id)).toEqual(Object.keys(CHALLENGE_TOWER_RECTS));
    expect(t.cells).toHaveLength(16);
    expect(t.cells[0].type).toBe('base');
    expect(t.cells.at(-1)!.type).toBe('crown');
    expect(t.cells.filter((c) => c.type === 'stairway')).toHaveLength(7);
    expect(t.core).toEqual([[600, 610, 890, 900]]);
    // 相邻两格共边（螺旋连续）
    for (let i = 1; i < t.cells.length; i++) {
      const [a, b] = [t.cells[i - 1].rect, t.cells[i].rect];
      expect(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]), t.cells[i].id).toBe(290);
    }
    // 塔顶在提示词里点名的位置 = 塔顶格子中心在画布上的百分比
    const c = t.cells.at(-1)!.rect;
    const x = Math.round((((c[0] + c[2]) / 2 + t.canvas.x) / t.canvas.w) * 100), y = Math.round((((c[1] + c[3]) / 2 + t.canvas.y) / t.canvas.h) * 100);
    expect(towerItems[0].prompt).toContain(`summit — a round dais`);
    expect(towerItems[0].prompt).toContain(`(centred about ${x}% from the left, ${y}% from the top)`);
  });
  it('渲染：画好就有 16 格（覆盖板模式 i0 / crown，王冠挑战传 dt0–dt15），名牌摘要可以指定；没画好退回 SVG 画法；占位不画底图', () => {
    const has = (k: string) => k === 'tower/scene-b' || k === 'woodland/plate';
    const p = redrawPlan('tower', has)!;
    expect(p.scene).toBe('/art/board-redraw/tower/scene-b.webp');
    expect(p.cells.map((c) => c.id).sort()).toEqual(Object.keys(TOWER_RECTS).sort());
    expect(p.cells.find((c) => c.id === 'crown')!.name).toBe('谕令王冠');
    expect(p.cells.find((c) => c.id === 'dt1')!.name).toBe('阶梯（1）');
    expect(p.overlays).toEqual([]);
    const ch = redrawPlan('tower', has, undefined, { rects: CHALLENGE_TOWER_RECTS, summary: (id) => `摘要${id}` })!;
    expect(ch.cells.map((c) => c.id)).toContain('dt15');
    expect(ch.cells.find((c) => c.id === 'dt15')!.name).toBe('谕令王冠（塔顶）');
    expect(ch.cells.find((c) => c.id === 'dt3')!.summary).toBe('摘要dt3');
    expect(ch.cells.find((c) => c.id === 'dt0')!.rect).toEqual(TOWER_RECTS.i0);
    expect(redrawPlan('tower', () => false)).toBeNull();
    expect(redrawPlan('tower', () => false, SCENE_PLACEHOLDER)!.scene).toBeNull();
  });
});

describe('主版图覆盖区：覆盖了哪些格子', () => {
  it('龙之国度换内域 8 格 + 王冠；大灾变地点真正变了的是中圈 4 格 + 内域 3 格，全部有覆盖风景接住', () => {
    expect(OVERLAY_SPOT.realm.cells.sort()).toEqual(DRAGON_REALM_SPACES.map((s) => s.id).sort());
    expect(CATACLYSM_RENAMED.sort()).toEqual(['i2', 'i5', 'i6', 'm1', 'm13', 'm15', 'm3']);
    expect(OVERLAY_SPOTS.filter((s) => s.pack === 'cataclysm').flatMap((s) => s.cells).sort()).toEqual([...CATACLYSM_RENAMED].sort());
  });
  it('名牌用覆盖后的格子：龙之国度优先于大灾变，其余照基础版图', () => {
    expect(overlaySpace('i1', { realm: true })!.name).toBe('龙石矿坑');
    expect(overlaySpace('i2', { cataclysm: true })!.name).toBe('冰霜尖塔');
    expect(overlaySpace('i2', { realm: true, cataclysm: true })!.name).toBe('吸血龙');
    expect(overlaySpace('m1', { cataclysm: true })!.name).toBe('城堡');
    expect(overlaySpace('m1', {})!.name).toBe('黑骑士');
    expect(overlaySpace('o5', { realm: true })!.name).toBe('丘陵');
  });
  it('要贴哪些：patch 先、中心图后；两个都开时内域只贴龙之国度', () => {
    expect(activeOverlays({})).toEqual([]);
    expect(activeOverlays({ realm: true })).toEqual(['realm']);
    expect(activeOverlays({ cataclysm: true })).toEqual(['cataclysm-m1', 'cataclysm-m3', 'cataclysm-left', 'cataclysm-center']);
    expect(activeOverlays({ cataclysm: true, realm: true })).toEqual(['cataclysm-m1', 'cataclysm-m3', 'cataclysm-left', 'realm']);
  });
  it('贴图位置：中心图和主版图中心图同一块；patch 盖住格子并留羽化余量，不出版图有效范围', () => {
    expect(MAIN_CENTER_RECT).toEqual(m.boards.main.center!.rect);
    expect(MAIN_INNER).toEqual(m.boards.main.hole);
    for (const s of OVERLAY_SPOTS) {
      expect(inside(s.rect, MAIN_CONTENT), s.id).toBe(true);
      if (s.kind === 'center') { expect(s.rect).toEqual(MAIN_CENTER_RECT); continue; }
      for (const id of s.cells) for (const r of overlayCellRects(id)) expect(inside([r[0] - 40, r[1] - 40, r[2] + 40, r[3] + 40], s.rect), id).toBe(true);
    }
  });
});

describe('主版图覆盖区：渲染方案', () => {
  const has = (k: string) => ['main/scene-a', 'main/scene-b', 'main/realm-b', 'main/cataclysm-m1-b', 'main/cataclysm-center-a'].includes(k);
  it('名牌换成覆盖后的名字，覆盖风景只贴和当前风景同一档画风的那张', () => {
    const f = { cataclysm: true };
    const p = redrawPlan('main', has, 'scene-b', { space: (id) => overlaySpace(id, f), overlays: activeOverlays(f) })!;
    const name = (id: string) => p.cells.find((c) => c.id === id)!.name;
    expect([name('m1'), name('m3'), name('m13'), name('m15'), name('i2'), name('i5'), name('i6')]).toEqual(['城堡', '树林', '沙漠', '丘陵', '冰霜尖塔', '变异者巢穴', '巫妖']);
    expect(p.cells.find((c) => c.id === 'i6')!.summary).toBe('掷骰失命');
    // scene-b：只有 cataclysm-m1-b 画好了（cataclysm-center-a 是另一档）
    expect(p.overlays).toEqual([{ id: 'cataclysm-m1-b', href: '/art/board-redraw/main/cataclysm-m1-b.webp', rect: OVERLAY_SPOT['cataclysm-m1'].rect }]);
    expect(redrawPlan('main', has, 'scene-a', { overlays: activeOverlays(f) })!.overlays.map((o) => o.id)).toEqual(['cataclysm-center-a']);
    const r = redrawPlan('main', has, 'scene-b', { space: (id) => overlaySpace(id, { realm: true }), overlays: ['realm'] })!;
    expect(r.overlays.map((o) => o.id)).toEqual(['realm-b']);
    expect(r.cells.find((c) => c.id === 'crown')!.summary).toBe('与龙王对决');
    // 占位不贴；不传 opts 时名字照基础版图
    expect(redrawPlan('main', has, SCENE_PLACEHOLDER, { overlays: ['realm'] })!.overlays).toEqual([]);
    expect(redrawPlan('main', has)!.cells.find((c) => c.id === 'm1')!.name).toBe('黑骑士');
  });
  it('覆盖后的名牌摘要都不超过 11 个字', () => {
    for (const f of [{ realm: true }, { cataclysm: true }]) {
      const p = redrawPlan('main', () => false, SCENE_PLACEHOLDER, { space: (id) => overlaySpace(id, f) })!;
      for (const c of p.cells) expect(c.summary.replace(/\s/g, '').length, `${c.id} ${c.summary}`).toBeLessThanOrEqual(11);
    }
  });
});

describe('主版图覆盖区：清单', () => {
  const items = m.items.filter((x) => x.kind === 'overlay');
  it('5 个覆盖区 × 三档画风 = 15 张，底图参考依赖主版图同一档画风', () => {
    expect(items).toHaveLength(15);
    expect(Object.keys(m.overlays).sort()).toEqual(OVERLAY_SPOTS.map((s) => s.id).sort());
    for (const it of items) {
      const o = m.overlays[it.spot!];
      expect(it.board).toBe('main');
      expect(it.id).toBe(overlayArtId(it.spot!, it.base!));
      expect(it.aspect).toBe('16:9');
      expect(it.ref![1]).toBe(`art-src/board-ref/main/${it.spot}-layout.png`);
      expect(it.ref![0]).toBe(o.kind === 'center' ? `art-src/board-redraw/main/${it.base}-center.png` : `art-src/board-ref/main/${it.id}-base.png`);
      expect(it.prompt).toMatch(/No text anywhere/);
      expect(it.refNote).toMatch(/Colour legend: .*\. Put/);
    }
    expect(new Set(items.map((x) => x.prompt)).size).toBe(15);
    // 现有条目不受影响：主版图仍是 3 张中心图
    expect(m.items.filter((x) => x.kind === 'center')).toHaveLength(3);
  });
  it('提示词：龙之国度点名全部龙的地点；大灾变内域只改三格、其余照旧；中圈 patch 说清楚原来是什么、换成什么', () => {
    const p = (id: string) => items.find((x) => x.id === id)!.prompt;
    for (const n of ['Dragonstone Mines', 'Vampiric Dragon', 'Dragon Hatchery', 'Hydra Dragon', 'Covetous Dragon', 'Dragonbone Crypt', 'Dragon King']) expect(p('realm-a')).toContain(n);
    expect(p('cataclysm-center-a')).toMatch(/Repaint only these 3 places/);
    for (const n of ['Frozen Spire', "Mutant's Den", 'the Lich']) expect(p('cataclysm-center-a')).toContain(n);
    expect(p('cataclysm-m1-a')).toMatch(/\(now the Black Knight\) becomes the Castle/);
    expect(p('cataclysm-left-a')).toMatch(/\(now the Castle\) becomes rolling green grassy hills/);
    expect(p('cataclysm-left-a')).toMatch(/becomes a Desert/);
  });
  it('patch 窗口：16:9，覆盖格整块落在窗口里，提示词里的位置落在格子的外接框里', () => {
    const st = m.boards.main.strip;
    for (const o of Object.values(m.overlays).filter((x) => x.kind === 'patch')) {
      const w = o.window!;
      expect([w.w, w.h]).toEqual([st.segW, st.padTop + st.t + st.padBot]);
      expect(w.u0).toBeGreaterThanOrEqual(0);
      expect(w.u0).toBeLessThan(st.len);
      expect(w.box[0]).toBeGreaterThan(0);
      expect(w.box[2]).toBeLessThan(w.w);
      // 中圈在横条的上半（v 小 = 靠内域）
      expect(w.box[3]).toBeLessThan(w.h / 2);
      for (const c of o.cells) {
        const r = MAIN_RECTS[c.id];
        const at = pctOnWindow(st, w, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2)!;
        expect(at[0] / 100 * w.w).toBeGreaterThanOrEqual(w.box[0]);
        expect(at[0] / 100 * w.w).toBeLessThanOrEqual(w.box[2]);
        expect(toStrip(st, r[0], r[1])).not.toBeNull();
      }
    }
    // m3 有一半在右上拐角：窗口跨过闭合环的终点
    expect(m.overlays['cataclysm-m3'].window!.u0 + st.segW).toBeGreaterThan(st.len);
  });
});
