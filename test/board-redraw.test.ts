// 版图重绘（方案 B：连续风景 + 细格线）：素材清单（scripts/artgen/board-manifest.ts）与渲染层的回退、名牌几何（src/client/game/board-art.ts）
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildBoardManifest, sceneCanvas, woodlandMask, BOARD_FILE } from '../scripts/artgen/board-manifest';
import { bendMesh, fromStrip, pctOnSeg, regionOf, toStrip, unrollMesh } from '../scripts/artgen/board-strip';
import { DEFAULT_SCENE, DETAIL_ZOOM, PLATE_FONT, SCENE_IDS, SCENE_PICK, SCENE_PLACEHOLDER, plateBox, redrawPlan, ruleSummary, sceneChoices, textWidth, uprightBox } from '../src/client/game/board-art';
import { WOODLAND_SPACES } from '../src/data';
import { WOODLAND_CONTENT, WOODLAND_EXTRA, WOODLAND_H, WOODLAND_HOLE, WOODLAND_RECTS, WOODLAND_W } from '../src/client/game/woodland-layout';

type Rect = [number, number, number, number];
const m = buildBoardManifest();
const segs = m.items.filter((x) => x.seg);
const inside = (r: Rect, o: Rect) => r[0] >= o[0] && r[1] >= o[1] && r[2] <= o[2] && r[3] <= o[3];
const overlap = (a: Rect, b: Rect) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

describe('版图重绘素材清单（方案 B）', () => {
  it('提交的 board-assets.json 与生成脚本一致（改了数据要重跑 board-manifest.ts）', () => {
    expect(JSON.parse(readFileSync(BOARD_FILE, 'utf8'))).toEqual(JSON.parse(JSON.stringify(m)));
  });
  it('林地：3 张风景候选（各两段横条）+ 1 个名牌零件，方案 A 的条目全部弃用', () => {
    expect(segs.filter((x) => x.kind === 'seg1').map((x) => x.scene)).toEqual([...SCENE_IDS]);
    expect(segs.filter((x) => x.kind === 'seg2').map((x) => x.id)).toEqual(SCENE_IDS.map((id) => `${id}-2`));
    expect(m.items.filter((x) => x.kind === 'frame').map((x) => x.id)).toEqual(['plate']);
    expect(m.items.length).toBe(7);
    const kinds = new Set(WOODLAND_SPACES.map((s) => s.kind));
    expect(m.deprecated).toEqual(expect.arrayContaining([...kinds].map((k) => `woodland/${k}`)));
    expect(m.deprecated).toEqual(expect.arrayContaining(['woodland/ground', 'woodland/border', 'woodland/corner']));
    for (const it of m.items) expect(m.deprecated).not.toContain(`${it.board}/${it.id}`);
  });
  it('风景画布：林地 1550×1365 放进 1:1 画布居中，裁回来正好是经典底图', () => {
    const b = m.boards.woodland;
    expect([b.w, b.h]).toEqual([WOODLAND_W, WOODLAND_H]);
    expect(b.canvas).toEqual({ w: 1550, h: 1550, x: 0, y: 93, aspect: '1:1' });
    expect(b.content).toEqual(WOODLAND_CONTENT);
    expect(b.hole).toEqual(WOODLAND_HOLE);
    for (const s of segs) expect(s.aspect).toBe('16:9');
    // 竖的版图用竖画幅
    expect(sceneCanvas(1000, 1400)).toEqual({ w: 1050, h: 1400, x: 25, y: 0, aspect: '3:4' });
    expect(sceneCanvas(1920, 1000)).toMatchObject({ aspect: '16:9', x: 0, y: 40 });
    expect(sceneCanvas(1024, 1024)).toEqual({ w: 1024, h: 1024, x: 0, y: 0, aspect: '1:1' });
  });
  it('参考图：展开段的去文字框底图 + 布局示意图，第二段另带续画参考，提示词交代各自用途', () => {
    for (const s of segs) {
      const n = s.seg!;
      expect(s.ref!.slice(0, 2)).toEqual([`art-src/board-ref/woodland/strip-masked-${n}.png`, `art-src/board-ref/woodland/strip-layout-${n}.png`]);
      expect(s.ref!.length).toBe(n === 2 ? 3 : 2);
      if (n === 2) { expect(s.ref![2]).toBe(`art-src/board-ref/woodland/cont-${s.scene}.png`); expect(s.refNote).toContain('{3}'); }
      expect(s.refNote).toContain('{1}');
      expect(s.refNote).toContain('{2}');
      expect(s.refNote).toMatch(/legend/i);
    }
    expect(new Set(segs.map((s) => s.prompt)).size).toBe(6);
  });
  it('提示词：横条全景、重力朝下、地标按位置点名、禁止文字和格线', () => {
    const p = segs.filter((s) => s.scene === 'scene-a').map((s) => s.prompt).join(' ');
    expect(p).toMatch(/continuous/);
    expect(p).toMatch(/gravity points straight down/);
    for (const name of ['Witch Tree', 'Faerie Ring', "Mab's Lair", 'Woodland Entrance', 'Crossroads', 'Meeting with Destiny']) expect(p).toContain(name);
    expect(p).toMatch(/Witch Tree[^;]*centred about \d+% from the left, \d+% from the top/);
    expect(p).toMatch(/no grid lines/);
    expect(p).toMatch(/No text/);
    expect(m.negative).toMatch(/no text/);
  });
  it('文字框涂抹区：每格都盖到（竖臂在右、横带在下、拐角格两边），不越过有效范围', () => {
    const mask = woodlandMask();
    for (const r of mask) expect(inside(r, WOODLAND_CONTENT)).toBe(true);
    for (const [id, r] of Object.entries(WOODLAND_RECTS)) expect(mask.some((k) => overlap(k, r)), id).toBe(true);
    // 竖臂格 w2：右侧 64 宽的竖条
    expect(mask.some((k) => k[0] <= WOODLAND_RECTS.w2[2] - 64 && k[2] >= WOODLAND_RECTS.w2[2] && k[1] <= WOODLAND_RECTS.w2[1])).toBe(true);
    // 底排靠右的泥沼 w25 在 x ≥ 916，但文字框在下方
    const w25 = WOODLAND_RECTS.w25;
    expect(mask.some((k) => k[0] <= w25[0] && k[2] >= w25[2] && k[1] <= w25[3] - 64)).toBe(true);
    // 拐角格 w4：下方横条把伸出去的附加区也盖上
    expect(mask.some((k) => k[0] <= WOODLAND_EXTRA.w4[0][0] && k[1] <= WOODLAND_RECTS.w4[3] - 64)).toBe(true);
  });
  it('布局示意图：29 格都有地形色，土路按路径走完全部格子，特殊格子有地标点', () => {
    const map = m.boards.woodland.map;
    expect(map.cells.map((c) => c.id).sort()).toEqual(Object.keys(WOODLAND_RECTS).sort());
    expect(map.cells.find((c) => c.id === 'w4')!.rects).toEqual([WOODLAND_RECTS.w4, ...WOODLAND_EXTRA.w4]);
    expect(map.road.length).toBe(30);
    expect(map.marks.map((k) => k.kind)).toEqual(expect.arrayContaining(['witch_tree', 'faerie_ring', 'mabs_lair', 'woodland_entrance', 'crossroads', 'meeting_with_destiny']));
    const color = (id: string) => map.cells.find((c) => c.id === id)!.color;
    expect(color('w17')).toBe(color('w14')); // 泥沼与沼泽地同属沼泽
    expect(color('w2')).not.toBe(color('w3'));
  });
});

describe('重绘版图的回退与风景选择', () => {
  const all = new Set(m.items.map((x) => `${x.board}/${x.scene ?? x.id}`));
  it('风景齐全：缺省用 B（晨雾），名牌底图有就用', () => {
    expect(DEFAULT_SCENE).toBe('scene-b');
    expect(SCENE_PICK).toEqual({});
    const p = redrawPlan('woodland', (k) => all.has(k))!;
    expect(p.cells).toHaveLength(29);
    expect(p.scene).toBe('/art/board-redraw/woodland/scene-b.webp');
    expect(p.sceneId).toBe('scene-b');
    // 版图画风指定的那张
    expect(redrawPlan('woodland', (k) => all.has(k), 'scene-a')!.sceneId).toBe('scene-a');
    expect(redrawPlan('woodland', (k) => all.has(k), 'scene-c')!.sceneId).toBe('scene-c');
    // 不认识的 id 当没指定
    expect(redrawPlan('woodland', (k) => all.has(k), 'scene-z')!.sceneId).toBe('scene-b');
    expect(p.plate).toBe('/art/board-redraw/woodland/plate.webp');
    expect(p.cells.find((c) => c.id === 'w4')!.extra).toEqual(WOODLAND_EXTRA.w4);
  });
  it('指定的画风这块版图没画好：先退回 B，B 也没画就用第一张已画好的', () => {
    const ac = (k: string) => k === 'woodland/scene-a' || k === 'woodland/scene-c';
    expect(redrawPlan('woodland', ac, 'scene-b')!.sceneId).toBe('scene-a');
    expect(redrawPlan('woodland', ac)!.sceneId).toBe('scene-a');
    const ab = (k: string) => k === 'woodland/scene-a' || k === 'woodland/scene-b';
    expect(redrawPlan('woodland', ab, 'scene-c')!.sceneId).toBe('scene-b');
  });
  it('指定候选；指定的没画好就退回 B / 第一张已画好的', () => {
    const has = (k: string) => k === 'woodland/scene-b' || k === 'woodland/scene-c';
    expect(sceneChoices('woodland', has)).toEqual(['scene-b', 'scene-c']);
    expect(redrawPlan('woodland', has)!.sceneId).toBe('scene-b');
    expect(redrawPlan('woodland', has, 'scene-c')!.scene).toBe('/art/board-redraw/woodland/scene-c.webp');
    expect(redrawPlan('woodland', has, 'scene-a')!.sceneId).toBe('scene-b');
    expect(redrawPlan('woodland', has)!.plate).toBeNull();
  });
  it('一张风景都没有 → 整块经典；开了经典占位 → 用经典底图垫底，格线名牌照画', () => {
    expect(redrawPlan('woodland', () => false)).toBeNull();
    expect(redrawPlan('woodland', (k) => k === 'woodland/plate' || k === 'woodland/glade')).toBeNull();
    const ph = redrawPlan('woodland', () => false, SCENE_PLACEHOLDER)!;
    expect(ph.scene).toBeNull();
    expect(ph.sceneId).toBe('classic');
    expect(ph.cells).toHaveLength(29);
    // 有风景也能强制占位
    expect(redrawPlan('woodland', (k) => all.has(k), SCENE_PLACEHOLDER)!.scene).toBeNull();
  });
  it('没有重绘方案的版图 → 整块经典', () => {
    expect(redrawPlan('city', () => true)).toBeNull();
    expect(redrawPlan('main', () => true, SCENE_PLACEHOLDER)).toBeNull();
    expect(sceneChoices('city', () => true)).toEqual([]);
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

describe('名牌几何', () => {
  it('转正：转 90° / 270° 时宽高对调，中心不变', () => {
    expect(uprightBox([0, 0, 200, 300], 0)).toEqual({ cx: 100, cy: 150, w: 200, h: 300 });
    expect(uprightBox([0, 0, 200, 300], 270)).toEqual({ cx: 100, cy: 150, w: 300, h: 200 });
    expect(uprightBox([0, 0, 200, 300], 180 + 90 * 2).w).toBe(200);
  });
  it('名牌在转正后的左上角，宽度不超过格子；放大后多一行摘要', () => {
    const r: Rect = [100, 200, 300, 416];
    const a = plateBox(r, 0, '林间空地', '抽 1 张', false);
    expect(a.x).toBeGreaterThan(100);
    expect(a.y).toBeGreaterThan(200);
    expect(a.x - 100).toBeLessThan(20);
    expect(a.w).toBeLessThan(200);
    expect(a.nameSize).toBe(PLATE_FONT.name);
    expect(a.sumSize).toBe(0);
    const b = plateBox(r, 0, '林间空地', '抽 1 张', true);
    expect(b.sumSize).toBe(PLATE_FONT.sum);
    expect(b.h).toBeGreaterThan(a.h);
    expect(b.sumY).toBeGreaterThan(b.nameY);
    expect(b.sumY).toBeLessThan(b.y + b.h);
    // 转 90°：转正坐标系里格子是横的，名牌贴着转正后的左上角
    const c = plateBox(r, 90, '林间空地', '', true);
    const u = uprightBox(r, 90);
    expect(c.x).toBeCloseTo(u.cx - u.w / 2 + 9);
    expect(c.y).toBeCloseTo(u.cy - u.h / 2 + 9);
    expect(c.sumSize).toBe(0);
  });
  it('长摘要缩小字号，不超出格子', () => {
    const r: Rect = [0, 0, 120, 200];
    const p = plateBox(r, 0, '天命之约', '掷 2 骰 · 抽差值张抽差值张', true);
    expect(p.w).toBeLessThanOrEqual(120 - 18);
    expect(p.sumSize).toBeLessThan(PLATE_FONT.sum);
    expect(textWidth('抽 1 张', 10)).toBeCloseTo(10 * (2 + 3 * 0.55));
    expect(DETAIL_ZOOM).toBeGreaterThan(0.85);
  });
});

describe('展开横条（重力向外辐射）', () => {
  const st = m.boards.woodland.strip;
  const near = (a: number[], b: number[]) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6);
  it('几何：带宽 598，两段 16:9 盖住全长，渐变区落在重叠里', () => {
    expect([st.px, st.py, st.t]).toEqual([WOODLAND_HOLE[2], WOODLAND_HOLE[3], 598]);
    const h = st.padTop + st.t + st.padBot;
    expect(Math.abs(st.segW / h - 16 / 9)).toBeLessThan(0.01);
    expect(st.segs[0]).toBe(0);
    expect(st.segs[1] + st.segW).toBe(st.len);
    expect(st.fade[0]).toBeGreaterThan(st.segs[1]);
    expect(st.fade[1]).toBeLessThan(st.segW);
    // 拐角外角的范数 t·2^(1/p) 不超出外缘外多画的部分
    expect(st.t * 2 ** (1 / st.p)).toBeLessThanOrEqual(st.t + st.padBot);
  });
  it('版图 ↔ 横条互逆；横带地面朝下、竖臂地面朝右、拐角斜向外', () => {
    for (const [x, y] of [[300, 900], [1000, 900], [1300, 1300], [1200, 400], [916, 1000], [1100, 751], [1500, 20]]) {
      const uv = toStrip(st, x, y)!;
      expect(near(fromStrip(st, uv[0], uv[1]), [x, y])).toBe(true);
    }
    expect(toStrip(st, 100, 100)).toBeNull();
    // 往外走 v 变大：横带往下、竖臂往右、拐角沿对角线
    expect(toStrip(st, 300, 1000)![1]).toBeGreaterThan(toStrip(st, 300, 900)![1]);
    expect(toStrip(st, 1400, 300)![1]).toBeGreaterThan(toStrip(st, 1000, 300)![1]);
    expect(toStrip(st, 1300, 1150)![1]).toBeGreaterThan(toStrip(st, 1100, 950)![1]);
    // 分界上连续：横带末端 = 拐角起点，拐角终点 = 竖臂起点
    expect(near(toStrip(st, st.px - st.r0, 1000, 'band')!, toStrip(st, st.px - st.r0, 1000, 'corner')!)).toBe(true);
    expect(near(toStrip(st, 1200, st.py - st.r0, 'arm')!, toStrip(st, 1200, st.py - st.r0, 'corner')!)).toBe(true);
    // 放射中心退进空洞：内角点 P 不再压成一个点（v > 0），最内圈的压缩不低于一半
    expect(toStrip(st, st.px, st.py)![1]).toBeGreaterThan(20);
    // 路走向：入口（竖臂顶端）在横条最右，天命之约（横带左下）在最左
    expect(toStrip(st, ...([1017, 100] as [number, number]))![0]).toBeGreaterThan(st.len - 120);
    expect(toStrip(st, 180, 1250)![0]).toBeLessThan(200);
    expect(regionOf(st, 1000, 800)).toBe('corner');
  });
  it('网格：弯回去不画空洞，格子不跨区；展开网格铺满一段', () => {
    const bend = bendMesh(st, WOODLAND_W, WOODLAND_H, 50);
    for (const [b] of bend) expect(b[2] <= st.px || b[0] >= st.px).toBe(true);
    expect(bend.some(([b]) => b[2] <= st.px && b[3] <= st.py)).toBe(false);
    const un = unrollMesh(st, 1, 0, 0, 50);
    expect(Math.max(...un.map(([b]) => b[2]))).toBe(st.segW);
    expect(Math.max(...un.map(([b]) => b[3]))).toBe(st.padTop + st.t + st.padBot);
  });
  it('地标位置按段换算：入口在第二段右端，天命之约在第一段左端', () => {
    expect(pctOnSeg(st, 1, 1017, 100)![0]).toBeGreaterThan(85);
    expect(pctOnSeg(st, 0, 1017, 100)).toBeNull();
    expect(pctOnSeg(st, 0, 180, 1250)![0]).toBeLessThan(15);
  });
});
