// 版图重绘：素材清单（scripts/artgen/board-manifest.ts）与渲染层的回退逻辑（src/client/game/board-art.ts）
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildBoardManifest, cellKinds, describeSpace, nearestAspect, woodlandPicture, BOARD_FILE } from '../scripts/artgen/board-manifest';
import { loopCorners, loopEdges, redrawPlan, ruleSummary, uprightBox } from '../src/client/game/board-art';
import { insetLoops } from '../src/client/game/outline';
import { WOODLAND_SPACES } from '../src/data';
import { WOODLAND_EXTRA, WOODLAND_RECTS } from '../src/client/game/woodland-layout';

const m = buildBoardManifest();
const cells = m.items.filter((x) => x.kind === 'cells');

describe('版图重绘素材清单', () => {
  it('提交的 board-assets.json 与生成脚本一致（改了数据要重跑 board-manifest.ts）', () => {
    expect(JSON.parse(readFileSync(BOARD_FILE, 'utf8'))).toEqual(JSON.parse(JSON.stringify(m)));
  });
  it('林地同种格子合并成一张，每格都有插画来源', () => {
    const kinds = new Set(WOODLAND_SPACES.map((s) => s.kind));
    expect(cells.map((c) => c.id).sort()).toEqual([...kinds].sort());
    expect(cells.flatMap((c) => c.spaces ?? []).sort()).toEqual(Object.keys(WOODLAND_RECTS).sort());
    expect(cells.find((c) => c.id === 'glade')!.spaces).toEqual(['w3', 'w8', 'w12', 'w15', 'w20']);
  });
  it('林地总量 15–20 张：格子插画 + 底纹 + 框饰（边框、名牌、角花）', () => {
    expect(m.items.length).toBeGreaterThanOrEqual(15);
    expect(m.items.length).toBeLessThanOrEqual(20);
    expect(m.items.filter((x) => x.kind === 'ground').map((x) => x.id)).toEqual(['ground']);
    expect(m.items.filter((x) => x.kind === 'frame').map((x) => x.id).sort()).toEqual(['border', 'corner', 'plate']);
    const keys = m.items.map((x) => `${x.board}/${x.id}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it('画幅按格子矩形比例取最接近的 Codex 画幅；拐角格是竖的，天命之约是宽的', () => {
    expect(nearestAspect(1)).toBe('1:1');
    expect(nearestAspect(0.68)).toBe('3:4');
    expect(nearestAspect(1.69)).toBe('16:9');
    const by = Object.fromEntries(cells.map((c) => [c.id, c]));
    expect(by.faerie_ring.aspect).toBe('3:4');
    expect(by.meeting_with_destiny.aspect).toBe('16:9');
    const r = WOODLAND_RECTS.w29;
    expect(by.meeting_with_destiny.ratio).toBeCloseTo((r[2] - r[0]) / (r[3] - r[1]), 2);
  });
  it('描述含格子英文名、人工地标和规则要素；参考图去掉文字框', () => {
    const fv = WOODLAND_SPACES.find((s) => s.kind === 'faerie_village')!;
    const d = describeSpace(fv);
    expect(d).toContain('Faerie Village');
    expect(d).toContain('lantern');
    expect(d).toContain('fate');
    for (const c of cells) {
      expect(c.ref).toBe(`art-src/board-ref/woodland/${c.id}.png`);
      expect(c.prompt.length).toBeGreaterThan(40);
    }
    // 竖臂格去掉右侧竖排文字框并转正，横带格去掉下方文字框，拐角格两边都去
    expect(woodlandPicture('w2', WOODLAND_RECTS.w2)).toEqual({ crop: [916, 218, 1055, 434], rot: 90 });
    expect(woodlandPicture('w7', WOODLAND_RECTS.w7).rot).toBe(0);
    expect(woodlandPicture('w7', WOODLAND_RECTS.w7).crop[3]).toBe(WOODLAND_RECTS.w7[3] - 64);
    expect(woodlandPicture('w4', WOODLAND_RECTS.w4)).toEqual({ crop: [916, 650, 1055, 891], rot: 0 });
  });
  it('参考图取同种格子里面积最大的那一格', () => {
    const k = cellKinds(WOODLAND_SPACES, WOODLAND_RECTS).find((x) => x.kind === 'dense_forest')!;
    expect(k.spaces).toEqual(['w13', 'w22', 'w28']);
    const area = (id: string) => { const r = WOODLAND_RECTS[id]; return (r[2] - r[0]) * (r[3] - r[1]); };
    const big = k.spaces.reduce((a, b) => (area(b) > area(a) ? b : a));
    expect(k.ref.crop).toEqual(WOODLAND_RECTS[big]);
  });
});

describe('重绘版图的回退', () => {
  const all = new Set(m.items.map((x) => `${x.board}/${x.id}`));
  it('素材齐全：每格都有插画、底纹和框饰', () => {
    const p = redrawPlan('woodland', (k) => all.has(k))!;
    expect(p.cells).toHaveLength(29);
    expect(p.cells.every((c) => c.art)).toBe(true);
    expect(p.ground).toBe('/art/board-redraw/woodland/ground.webp');
    expect(p.cells.find((c) => c.id === 'w4')!.extra).toEqual(WOODLAND_EXTRA.w4);
    expect(p.cells.find((c) => c.id === 'w3')!.art).toBe('/art/board-redraw/woodland/glade.webp');
  });
  it('一张格子插画都没有，或者没有重绘方案的版图 → 整块经典', () => {
    expect(redrawPlan('woodland', () => false)).toBeNull();
    expect(redrawPlan('woodland', (k) => k === 'woodland/ground')).toBeNull();
    expect(redrawPlan('city', () => true)).toBeNull();
    expect(redrawPlan('main', () => true)).toBeNull();
  });
  it('只画了一部分：没画的格子退回经典（art = null），底纹、框饰缺了用 SVG 兜底', () => {
    const p = redrawPlan('woodland', (k) => k === 'woodland/glade' || k === 'woodland/woods')!;
    expect(p).not.toBeNull();
    expect(p.ground).toBeNull();
    expect(p.border).toBeNull();
    expect(p.plate).toBeNull();
    expect(p.cells.filter((c) => c.art).map((c) => c.id).sort()).toEqual(['w10', 'w12', 'w15', 'w16', 'w2', 'w20', 'w3', 'w6', 'w8'].sort());
    expect(p.cells.find((c) => c.id === 'w4')!.art).toBeNull();
  });
  it('名牌上的中文名和规则摘要', () => {
    const p = redrawPlan('woodland', (k) => all.has(k))!;
    const w = (id: string) => p.cells.find((c) => c.id === id)!;
    expect(w('w1').name).toBe('林地入口');
    expect(w('w5').summary).toBe('抽 2 张');
    expect(w('w27').summary).toBe('与玛布女王战斗');
    for (const c of p.cells) expect(c.summary.replace(/\s/g, '').length, c.id).toBeLessThanOrEqual(11);
    expect(ruleSummary({ kind: 'x', text: '这是一句很长很长很长的规则文字。后面', draw: undefined })).toBe('这是一句很长很长很…');
  });
});

describe('BoardArt 的几何', () => {
  it('转正：转 90° / 270° 时宽高对调，中心不变', () => {
    expect(uprightBox([0, 0, 200, 300], 0)).toEqual({ cx: 100, cy: 150, w: 200, h: 300 });
    expect(uprightBox([0, 0, 200, 300], 270)).toEqual({ cx: 100, cy: 150, w: 300, h: 200 });
    expect(uprightBox([0, 0, 200, 300], 180 + 90 * 2).w).toBe(200);
  });
  it('L 形拐角格：6 条边，5 个凸角放角花，凹角不放', () => {
    const [loop] = insetLoops([WOODLAND_RECTS.w4, ...WOODLAND_EXTRA.w4], 6);
    expect(loopEdges(loop)).toHaveLength(6);
    expect(loopCorners(loop)).toHaveLength(5);
    // 单个矩形：左上角的角花不转，出边朝右
    const [sq] = insetLoops([[0, 0, 100, 100]], 0);
    expect(loopCorners(sq).map((k) => k.angle)).toEqual([0, 90, 180, -90]);
    expect(loopEdges(sq)[0]).toEqual({ x: 0, y: 0, len: 100, angle: 0 });
  });
});
