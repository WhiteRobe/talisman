// 版图重绘第二轮：龙之塔（塔顶俯视图）与主版图覆盖区（龙之国度 / 大灾变）的清单、几何与渲染方案
import { describe, expect, it } from 'vitest';
import { buildBoardManifest } from '../scripts/artgen/board-manifest';
import { pctOnWindow, regionOf, toStrip } from '../scripts/artgen/board-strip';
import { SCENE_IDS, SCENE_PLACEHOLDER, redrawPlan } from '../src/client/game/board-art';
import { BRIDGE_LANDING, BRIDGE_LINE, CATACLYSM_RENAMED, CORNER_CELLS, MAIN_CENTER_RECT, MAIN_CONTENT, MAIN_INNER, OVERLAY_SPOT, OVERLAY_SPOTS, activeOverlays, cornerCanvasPt, overlayArea, overlayArtId, overlayCellRects, overlayMaskRects, overlaySpace } from '../src/client/game/board-overlay';
import { CHALLENGE_TOWER_RECTS, TOWER_H, TOWER_RECTS, TOWER_W } from '../src/client/game/tower-layout';
import { BOARD_H, BOARD_W, RECTS as MAIN_RECTS } from '../src/client/game/layout';
import { BRIDGE } from '../src/data/board';
import { DRAGON_REALM_SPACES, SPACE } from '../src/data';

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
  it('要贴哪些：角块先、patch 其次（桥在大灾变 m3 之后）、中心图最后；角块和桥一律贴；两个都开时内域只贴龙之国度', () => {
    const corners = ['corner-tl', 'corner-tr', 'corner-br', 'corner-bl'];
    expect(activeOverlays({})).toEqual([...corners, 'bridge']);
    expect(activeOverlays({ realm: true })).toEqual([...corners, 'bridge', 'realm']);
    expect(activeOverlays({ cataclysm: true })).toEqual([...corners, 'cataclysm-m1', 'cataclysm-m3', 'cataclysm-left', 'bridge', 'cataclysm-center']);
    expect(activeOverlays({ cataclysm: true, realm: true })).toEqual([...corners, 'cataclysm-m1', 'cataclysm-m3', 'cataclysm-left', 'bridge', 'realm']);
  });
  it('贴图位置：中心图和主版图中心图同一块；patch 盖住格子并留羽化余量，不出版图有效范围', () => {
    expect(MAIN_CENTER_RECT).toEqual(m.boards.main.center!.rect);
    expect(MAIN_INNER).toEqual(m.boards.main.hole);
    for (const s of OVERLAY_SPOTS) {
      expect(inside(s.rect, MAIN_CONTENT), s.id).toBe(true);
      if (s.kind === 'center') { expect(s.rect).toEqual(MAIN_CENTER_RECT); continue; }
      // 羽化余量（贴着版图外缘的一侧到有效范围为止）
      const pad = (r: Rect): Rect => [Math.max(MAIN_CONTENT[0], r[0] - 40), Math.max(MAIN_CONTENT[1], r[1] - 40), Math.min(MAIN_CONTENT[2], r[2] + 40), Math.min(MAIN_CONTENT[3], r[3] + 40)];
      for (const r of overlayArea(s)) expect(inside(pad(r), s.rect), s.id).toBe(true);
    }
  });
});

describe('主版图修补：四个角块', () => {
  const st = m.boards.main.strip;
  const corners = OVERLAY_SPOTS.filter((s) => s.kind === 'corner');
  const outer: Record<string, [number, number]> = { 'corner-tl': [MAIN_CONTENT[0], MAIN_CONTENT[1]], 'corner-tr': [MAIN_CONTENT[2], MAIN_CONTENT[1]], 'corner-br': [MAIN_CONTENT[2], MAIN_CONTENT[3]], 'corner-bl': [MAIN_CONTENT[0], MAIN_CONTENT[3]] };
  it('四个角各一块：角格（村庄、礼拜堂、城市、酒馆）+ 相邻三格，正方形（1:1 画幅），版图外角正好是一个角', () => {
    expect(corners.map((s) => s.id)).toEqual(['corner-tl', 'corner-tr', 'corner-br', 'corner-bl']);
    expect(corners.map((s) => SPACE[s.cells[0]].kind)).toEqual(['village', 'chapel', 'city', 'tavern']);
    for (const s of corners) {
      expect(s.pack).toBe('base');
      expect(s.rect[2] - s.rect[0], s.id).toBe(s.rect[3] - s.rect[1]);
      expect(inside(s.rect, MAIN_CONTENT), s.id).toBe(true);
      const [ox, oy] = outer[s.id];
      expect(s.rect[0] === ox || s.rect[2] === ox, s.id).toBe(true);
      expect(s.rect[1] === oy || s.rect[3] === oy, s.id).toBe(true);
      // 四块不重叠
      for (const t of corners) if (t !== s) expect(s.rect[0] < t.rect[2] && t.rect[0] < s.rect[2] && s.rect[1] < t.rect[3] && t.rect[1] < s.rect[3], `${s.id} × ${t.id}`).toBe(false);
    }
  });
  it('重画的格子 = 中心落在横条拐角放射区里的外圈格（拉伸就出在这里）', () => {
    const cornerPiece = (id: string) => { const r = MAIN_RECTS[id]; return st.pieces[regionOf(st, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2)].kind === 'corner'; };
    const outerRing = Object.keys(MAIN_RECTS).filter((id) => /^o\d+$/.test(id));
    expect(outerRing.filter(cornerPiece).sort()).toEqual(Object.values(CORNER_CELLS).flat().sort());
  });
  it('转向：版图外角转到画布右下，四个角朝向一致；角格在画布右下那一片', () => {
    for (const s of corners) {
      const [ox, oy] = outer[s.id];
      expect(cornerCanvasPt(s.rect, s.rot!, ox, oy), s.id).toEqual([1, 1]);
      const r = MAIN_RECTS[s.cells[0]];
      const [px, py] = cornerCanvasPt(s.rect, s.rot!, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2);
      expect(px, s.id).toBeGreaterThan(0.6);
      expect(py, s.id).toBeGreaterThan(0.6);
      // 内域角（离外角最远的那个格子角）在左上那一半
      const [ix, iy] = cornerCanvasPt(s.rect, s.rot!, ox === MAIN_CONTENT[0] ? MAIN_INNER[0] : MAIN_INNER[2], oy === MAIN_CONTENT[1] ? MAIN_INNER[1] : MAIN_INNER[3]);
      expect(ix + iy, s.id).toBeLessThan(1);
    }
    // 转 4 次回到原样；转 1 次：左上角 → 右上角
    expect(cornerCanvasPt([0, 0, 100, 50], 4, 10, 20)).toEqual([0.1, 0.4]);
    expect(cornerCanvasPt([0, 0, 100, 50], 1, 0, 0)).toEqual([1, 0]);
  });
  it('羽化蒙版：贴着版图外缘的边伸到图边（外缘不羽化），朝里的边留在格线上', () => {
    const tl = overlayMaskRects(OVERLAY_SPOT['corner-tl']);
    expect(tl[0]).toEqual([0, 0, MAIN_RECTS.o0[2], MAIN_RECTS.o0[3]]);
    const br = overlayMaskRects(OVERLAY_SPOT['corner-br']);
    expect(br[0]).toEqual([MAIN_RECTS.o12[0], MAIN_RECTS.o12[1], BOARD_W, BOARD_H]);
    // 中圈的 patch 不碰外缘，蒙版就是格子本身
    expect(overlayMaskRects(OVERLAY_SPOT['cataclysm-m1'])).toEqual(overlayCellRects('m1'));
  });
});

describe('主版图修补：哨兵的桥', () => {
  const s = OVERLAY_SPOT.bridge;
  it('哨兵格 + 河面 + 对岸 m3 靠河那一截；桥从哨兵格跨过风暴河（y = 296）落到 m3', () => {
    expect(s.kind).toBe('patch');
    expect(s.cells).toEqual([BRIDGE.outer]);
    expect(overlayArea(s)).toEqual([MAIN_RECTS[BRIDGE.outer], BRIDGE_LANDING]);
    const m3 = MAIN_RECTS[BRIDGE.middle];
    expect(inside(BRIDGE_LANDING, m3)).toBe(true);
    expect(BRIDGE_LANDING[1]).toBe(MAIN_RECTS[BRIDGE.outer][3]);
    const [near, far] = BRIDGE_LINE;
    expect(inside([near[0], near[1], near[0], near[1]], MAIN_RECTS[BRIDGE.outer])).toBe(true);
    expect(inside([far[0], far[1], far[0], far[1]], m3)).toBe(true);
    expect(near[1]).toBeLessThan(296);
    expect(far[1]).toBeGreaterThan(296);
    // 桥落脚的那一截要接上中圈的路（m3 中心那一排）
    expect(BRIDGE_LANDING[3]).toBeGreaterThanOrEqual(far[1]);
  });
});

describe('主版图覆盖区：渲染方案', () => {
  const has = (k: string) => ['main/scene-a', 'main/scene-b', 'main/realm-b', 'main/cataclysm-m1-b', 'main/cataclysm-center-a'].includes(k);
  it('角块、桥画好就贴（同一档画风），没画好照旧', () => {
    const has2 = (k: string) => ['main/scene-b', 'main/corner-tl-b', 'main/corner-br-a', 'main/bridge-b'].includes(k);
    const p = redrawPlan('main', has2, 'scene-b', { overlays: activeOverlays({}) })!;
    expect(p.overlays).toEqual([
      { id: 'corner-tl-b', href: '/art/board-redraw/main/corner-tl-b.webp', rect: OVERLAY_SPOT['corner-tl'].rect },
      { id: 'bridge-b', href: '/art/board-redraw/main/bridge-b.webp', rect: OVERLAY_SPOT.bridge.rect },
    ]);
    expect(redrawPlan('main', (k) => k === 'main/scene-b', 'scene-b', { overlays: activeOverlays({}) })!.overlays).toEqual([]);
  });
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
  it('10 个覆盖区 × 三档画风 = 30 张（扩展 15 + 角块 12 + 桥 3），底图参考依赖主版图同一档画风；修补类多一张经典参考', () => {
    expect(items).toHaveLength(30);
    expect(items.filter((x) => x.spot!.startsWith('corner-'))).toHaveLength(12);
    expect(items.filter((x) => x.spot === 'bridge')).toHaveLength(3);
    expect(Object.keys(m.overlays).sort()).toEqual(OVERLAY_SPOTS.map((s) => s.id).sort());
    for (const it of items) {
      const o = m.overlays[it.spot!];
      expect(it.board).toBe('main');
      expect(it.id).toBe(overlayArtId(it.spot!, it.base!));
      expect(it.aspect).toBe(o.kind === 'corner' ? '1:1' : '16:9');
      expect(it.ref!.at(-1)).toBe(`art-src/board-ref/main/${it.spot}-layout.png`);
      expect(it.ref![0]).toBe(o.kind === 'center' ? `art-src/board-redraw/main/${it.base}-center.png` : `art-src/board-ref/main/${it.id}-base.png`);
      if (o.pack === 'base') {
        expect(it.ref).toHaveLength(3);
        expect(it.ref![1]).toBe(`art-src/board-ref/main/${it.spot}-classic.png`);
        expect(it.refNote).toMatch(/\{2\} is the original printed board/);
        expect(it.refNote).toMatch(/Colour legend: .*\. Keep the same framing/);
      } else {
        expect(it.ref).toHaveLength(2);
        expect(it.refNote).toMatch(/Colour legend: .*\. Put/);
      }
      expect(it.prompt).toMatch(/No text anywhere/);
    }
    expect(new Set(items.map((x) => x.prompt)).size).toBe(30);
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
  it('角块提示词：说明外角在右下、原图被拉伸、按经典比例重画；角格地标点名，位置和转向一致', () => {
    const p = (id: string) => items.find((x) => x.id === id)!.prompt;
    for (const [id, name] of [['corner-tl-a', 'the Village'], ['corner-tr-b', 'the Chapel'], ['corner-br-c', 'the City'], ['corner-bl-a', 'the Tavern']]) {
      expect(p(id)).toContain(`${name} — `);
      expect(p(id)).toMatch(/outer corner of the board is at the bottom-right/);
      expect(p(id)).toMatch(/badly stretched/);
      expect(p(id)).toMatch(/undistorted/);
    }
    const o = m.overlays['corner-tr'], r = MAIN_RECTS.o6;
    const [px, py] = cornerCanvasPt(o.rect, o.rot!, Math.round((r[0] + r[2]) / 2), Math.round((r[1] + r[3]) / 2));
    expect(p('corner-tr-a')).toContain(`(centred about ${Math.round(px * 100)}% from the left, ${Math.round(py * 100)}% from the top) — the main landmark`);
  });
  it('桥提示词：桥完整横跨河面、两头落在两岸的路上；参考图说明经典版图上桥是通的', () => {
    const it = items.find((x) => x.id === 'bridge-b')!;
    expect(it.prompt).toMatch(/spans the WHOLE width of the river from bank to bank/);
    expect(it.prompt).toMatch(/near end starts on the dirt road of the near bank/);
    expect(it.prompt).toMatch(/far end lands on dry ground on the far bank and joins the dirt road/);
    expect(it.prompt).toMatch(/must not stop at the water's edge/);
    expect(it.refNote).toMatch(/bridge crosses the whole river/);
    // 横条上近岸（外圈）在下、对岸（中圈）在上
    const st = m.boards.main.strip, w = m.overlays.bridge.window!;
    const [near, far] = BRIDGE_LINE;
    expect(pctOnWindow(st, w, ...near)![1]).toBeGreaterThan(pctOnWindow(st, w, ...far)![1]);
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
      // 大灾变的几格在中圈：横条的上半（v 小 = 靠内域）；桥从外圈跨到中圈
      if (o.pack === 'cataclysm') expect(w.box[3]).toBeLessThan(w.h / 2);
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
