// 版图重绘（方案 B：连续风景 + 细格线）：素材清单（scripts/artgen/board-manifest.ts）与渲染层的回退、名牌几何（src/client/game/board-art.ts）
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildBoardManifest, sceneCanvas, woodlandMask, cityMask, dungeonMask, highlandMask, mainMask, BOARD_FILE, CITY_CONTENT, DUNGEON_CONTENT, HIGHLAND_CONTENT, MAIN_CONTENT, MAIN_INNER } from '../scripts/artgen/board-manifest';
import { RING_SQUASH, bendMesh, edgeV, fromStrip, pctOnSeg, regionOf, ringSquash, stripRegion, toStrip, unrollMesh, type StripSpec } from '../scripts/artgen/board-strip';
import { DEFAULT_SCENE, DETAIL_ZOOM, PLATE_FONT, SCENE_IDS, SCENE_PICK, SCENE_PLACEHOLDER, plateBox, redrawPlan, ruleSummary, sceneChoices, textWidth, uprightBox } from '../src/client/game/board-art';
import { WOODLAND_SPACES } from '../src/data';
import { WOODLAND_CONTENT, WOODLAND_EXTRA, WOODLAND_H, WOODLAND_HOLE, WOODLAND_RECTS, WOODLAND_W } from '../src/client/game/woodland-layout';
import { CITY_RECTS } from '../src/client/game/city-layout';
import { DUNGEON_RECTS } from '../src/client/game/dungeon-layout';
import { HIGHLAND_RECTS } from '../src/client/game/highland-layout';
import { RECTS as MAIN_RECTS } from '../src/client/game/layout';

type Rect = [number, number, number, number];
const m = buildBoardManifest();
const segs = m.items.filter((x) => x.seg && x.board === 'woodland');
const inside = (r: Rect, o: Rect) => r[0] >= o[0] && r[1] >= o[1] && r[2] <= o[2] && r[3] <= o[3];
const overlap = (a: Rect, b: Rect) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

describe('版图重绘素材清单（方案 B）', () => {
  it('提交的 board-assets.json 与生成脚本一致（改了数据要重跑 board-manifest.ts）', () => {
    expect(JSON.parse(readFileSync(BOARD_FILE, 'utf8'))).toEqual(JSON.parse(JSON.stringify(m)));
  });
  it('林地：3 张风景候选（各两段横条）+ 1 个名牌零件，方案 A 的条目全部弃用', () => {
    expect(segs.filter((x) => x.kind === 'seg1').map((x) => x.scene)).toEqual([...SCENE_IDS]);
    expect(segs.filter((x) => x.kind === 'seg2').map((x) => x.id)).toEqual(SCENE_IDS.map((id) => `${id}-2`));
    // 名牌只画一张（林地那条），所有版图共用
    expect(m.items.filter((x) => x.kind === 'frame').map((x) => `${x.board}/${x.id}`)).toEqual(['woodland/plate']);
    expect(m.items.filter((x) => x.board === 'woodland').length).toBe(7);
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
  it('没有重绘方案的版图 → 整块经典（深渊国度已是单格插画）；龙之塔没画好也退回经典', () => {
    expect(redrawPlan('deep', () => true, SCENE_PLACEHOLDER)).toBeNull();
    expect(sceneChoices('deep', () => true)).toEqual([]);
    expect(redrawPlan('tower', () => false)).toBeNull();
  });
  it('所有版图都有重绘方案：没画好退回经典，画好 / 占位时格子齐全，名牌共用林地那张', () => {
    const counts: Record<string, [Record<string, unknown>, number]> = { city: [CITY_RECTS, 30], dungeon: [DUNGEON_RECTS, 29], highland: [HIGHLAND_RECTS, 29], main: [MAIN_RECTS, 49] };
    for (const [b, [rects, n]] of Object.entries(counts)) {
      expect(redrawPlan(b, () => false), b).toBeNull();
      expect(redrawPlan(b, (k) => k === 'woodland/plate'), b).toBeNull();
      const p = redrawPlan(b, (k) => k === `${b}/scene-b` || k === 'woodland/plate')!;
      expect(p.sceneId).toBe('scene-b');
      expect(p.scene).toBe(`/art/board-redraw/${b}/scene-b.webp`);
      expect(p.plate).toBe('/art/board-redraw/woodland/plate.webp');
      expect(p.cells.map((c) => c.id).sort()).toEqual(Object.keys(rects).sort());
      expect(p.cells).toHaveLength(n);
      for (const c of p.cells) expect(c.summary.replace(/\s/g, '').length, c.id).toBeLessThanOrEqual(11);
      expect(redrawPlan(b, () => false, SCENE_PLACEHOLDER)!.scene).toBeNull();
      expect(redrawPlan(b, (k) => k === `${b}/scene-c`, 'scene-a')!.sceneId).toBe('scene-c');
    }
    // 主版图中圈 L 形角格补上伸出去的那一截；某块版图自己有名牌就用自己的
    expect(redrawPlan('main', () => false, SCENE_PLACEHOLDER)!.cells.find((c) => c.id === 'm4')!.extra).toHaveLength(1);
    expect(redrawPlan('main', (k) => k === 'main/plate' || k === 'main/scene-a' || k === 'woodland/plate')!.plate).toBe('/art/board-redraw/main/plate.webp');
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
  it('格子左上角有指引徽章：名牌往右让出徽章，仍不超出格子；redrawPlan 带上让位', () => {
    const r: Rect = [100, 200, 300, 416];
    const a = plateBox(r, 0, '威能之门', '', false);
    const b = plateBox(r, 0, '威能之门', '', false, 82);
    expect(b.x - a.x).toBeCloseTo(82);
    expect(b.x + b.w).toBeLessThanOrEqual(300 - 9 + 0.01);
    // 窄格最多让到一半
    const n = plateBox([0, 0, 120, 200], 0, '威能之门', '', false, 82);
    expect(n.x).toBeLessThanOrEqual(60);
    const plan = redrawPlan('main', () => true, 'scene-b', { indent: (id) => (id === 'm0' ? 82 : 0) })!;
    expect(plan.cells.find((c) => c.id === 'm0')!.indent).toBe(82);
    expect(plan.cells.find((c) => c.id === 'm1')!.indent).toBe(0);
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
  const near = (a: number[], b: number[], eps = 1e-6) => a.every((v, i) => Math.abs(v - b[i]) < eps);
  /** 林地的三段：横带、拐角、竖臂 */
  const BAND = 0, CORNER = 1, ARM = 2;
  it('几何：带宽 598，两段 16:9 盖住全长，渐变区落在重叠里', () => {
    expect([st.px, st.py, st.t]).toEqual([WOODLAND_HOLE[2], WOODLAND_HOLE[3], 598]);
    const h = st.padTop + st.t + st.padBot;
    expect(Math.abs(st.segW / h - 16 / 9)).toBeLessThan(0.01);
    expect(st.segs[0]).toBe(0);
    expect(st.segs[1] + st.segW).toBe(st.len);
    expect(st.fade[0]).toBeGreaterThan(st.segs[1]);
    expect(st.fade[1]).toBeLessThan(st.segW);
    expect(st.fades).toEqual([st.fade]);
    // 拐角外角的范数 t·2^(1/p) 不超出外缘外多画的部分
    expect(st.t * 2 ** (1 / st.p)).toBeLessThanOrEqual(st.t + st.padBot);
  });
  it('版图 ↔ 横条互逆；横带地面朝下、竖臂地面朝右、拐角斜向外', () => {
    for (const [x, y] of [[300, 900], [1000, 900], [1300, 1300], [1200, 400], [916, 1000], [1100, 751], [1500, 20]]) {
      const uv = toStrip(st, x, y)!;
      expect(near(fromStrip(st, uv[0], uv[1]), [x, y])).toBe(true);
    }
    expect(toStrip(st, 100, 100)).toBeNull();
    expect(toStrip(st, 300, 1000)![1]).toBeGreaterThan(toStrip(st, 300, 900)![1]);
    expect(toStrip(st, 1400, 300)![1]).toBeGreaterThan(toStrip(st, 1000, 300)![1]);
    expect(toStrip(st, 1300, 1150)![1]).toBeGreaterThan(toStrip(st, 1100, 950)![1]);
    // 分界上连续：横带末端 = 拐角起点，拐角终点 = 竖臂起点
    expect(near(toStrip(st, st.px! - st.r0, 1000, BAND)!, toStrip(st, st.px! - st.r0, 1000, CORNER)!)).toBe(true);
    expect(near(toStrip(st, 1200, st.py! - st.r0, ARM)!, toStrip(st, 1200, st.py! - st.r0, CORNER)!)).toBe(true);
    // 放射中心退进空洞：内角点 P 不再压成一个点
    expect(toStrip(st, st.px!, st.py!)![1]).toBeGreaterThan(20);
    // 路走向：入口（竖臂顶端）在横条最右，天命之约（横带左下）在最左
    expect(toStrip(st, 1017, 100)![0]).toBeGreaterThan(st.len - 120);
    expect(toStrip(st, 180, 1250)![0]).toBeLessThan(200);
    expect(regionOf(st, 1000, 800)).toBe(CORNER);
  });
  it('林地几何与改造前的公式逐点一致（清单旧字段不变，已生成的风景重新后处理结果不变）', () => {
    // 改造前 board-strip.ts 的林地公式
    const qa = (p: number) => {
      let s = 0, pv = [0, 1];
      for (let i = 1; i <= 400; i++) {
        const th = (i / 400) * (Math.PI / 2), a = Math.sin(th), c = Math.cos(th), k = (Math.abs(a) ** p + Math.abs(c) ** p) ** (1 / p);
        s += Math.hypot(a / k - pv[0], c / k - pv[1]); pv = [a / k, c / k];
      }
      return s;
    };
    expect(st.lc).toBe(Math.round((st.r0 + st.t / 2) * qa(st.p)));
    const cx = st.px! - st.r0, cy = st.py! - st.r0, band = cx - st.x0!;
    const old = (x: number, y: number): [number, number] | null => {
      if (x < st.px! && y < st.py!) return null;
      if (x >= cx && y >= cy) { const dx = x - cx, dy = y - cy, n = (dx ** 4 + dy ** 4) ** 0.25; return [band + (Math.atan2(dx, dy) / (Math.PI / 2)) * st.lc, n - st.r0]; }
      return x < cx ? [x - st.x0!, y - st.py!] : [band + st.lc + (cy - y), x - st.px!];
    };
    for (let x = 0; x < WOODLAND_W; x += 97) for (let y = 0; y < WOODLAND_H; y += 89) {
      const a = old(x, y), b = toStrip(st, x, y);
      if (!a) expect(b).toBeNull(); else expect(near(b!, a, 1e-9)).toBe(true);
    }
  });
  it('网格：弯回去不画空洞，格子不跨区；展开网格铺满一段', () => {
    const bend = bendMesh(st, WOODLAND_W, WOODLAND_H, 50);
    for (const [b] of bend) expect(b[2] <= st.px! || b[0] >= st.px!).toBe(true);
    expect(bend.some(([b]) => b[2] <= st.px! && b[3] <= st.py!)).toBe(false);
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

/** 通用检查：互逆、相邻段在分界上连续、各段 16:9 且相邻段重叠、渐变区落在重叠里 */
function checkStrip(st: StripSpec, pts: [number, number][]) {
  for (const [x, y] of pts) {
    const uv = toStrip(st, x, y);
    expect(uv, `${x},${y}`).not.toBeNull();
    const back = fromStrip(st, uv![0], uv![1]);
    expect(Math.abs(back[0] - x) + Math.abs(back[1] - y), `${x},${y}`).toBeLessThan(1e-6);
  }
  for (let i = 0; i < st.pieces.length; i++) {
    const nx = i + 1 < st.pieces.length ? i + 1 : st.closed ? 0 : -1;
    if (nx < 0) continue;
    const u = nx ? st.pieces[nx].u0 : st.len;
    for (const v of [0, st.t / 2, st.t]) {
      const a = fromStrip(st, u, v, i), b = fromStrip(st, nx ? u : 0, v, nx);
      expect(Math.hypot(a[0] - b[0], a[1] - b[1]), `piece ${i}|${nx} v=${v}`).toBeLessThan(1e-6);
    }
  }
  const h = st.padTop + st.t + st.padBot;
  expect(Math.abs(st.segW / h - 16 / 9)).toBeLessThan(0.01);
  expect(st.fades).toHaveLength(st.closed ? st.segs.length : st.segs.length - 1);
  st.fades.forEach(([a, b], k) => {
    const next = k + 1 < st.segs.length ? st.segs[k + 1] : st.len;
    expect(a).toBeGreaterThan(next);
    expect(b).toBeLessThan(st.segs[k] + st.segW);
  });
  if (st.closed) expect(st.segs.at(-1)! + st.segW).toBeGreaterThan(st.len); else expect(st.segs.at(-1)! + st.segW).toBe(st.len);
}
const mid = (r: Rect): [number, number] => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];

describe('其余版图的展开', () => {
  it('城市：朝向同林地（空洞左上），两段；无赖公会在第一段左端、大神殿在第二段右端，商店在外侧', () => {
    const st = m.boards.city.strip;
    expect(st.shape).toBe('L');
    expect(st.pieces.map((p) => p.at)).toEqual(['bottom', 'br', 'right']);
    expect(st.segs).toHaveLength(2);
    checkStrip(st, [[200, 900], [700, 1300], [1000, 1000], [1400, 1300], [1200, 300], [1500, 100]]);
    expect(toStrip(st, 1500, 300)![1]).toBeGreaterThan(toStrip(st, 1000, 300)![1]);
    expect(toStrip(st, 300, 1300)![1]).toBeGreaterThan(toStrip(st, 300, 850)![1]);
    expect(pctOnSeg(st, 1, ...mid(CITY_RECTS.c29))![0]).toBeGreaterThan(80);
    expect(pctOnSeg(st, 0, ...mid(CITY_RECTS.c24))![0]).toBeLessThan(20);
    expect(toStrip(st, ...mid(CITY_RECTS.c20))![1]).toBeGreaterThan(toStrip(st, ...mid(CITY_RECTS.c11))![1]);
    expect(toStrip(st, ...mid(CITY_RECTS.c27))![1]).toBeGreaterThan(toStrip(st, ...mid(CITY_RECTS.c7))![1]);
  });
  it('地下城 / 高地：空洞右上，竖臂地面朝左；从竖臂顶端（入口）展开到横带右端，画面不镜像', () => {
    for (const [b, rects, first, last] of [['dungeon', DUNGEON_RECTS, 'd1', 'd29'], ['highland', HIGHLAND_RECTS, 'h1', 'h29']] as const) {
      const st = m.boards[b].strip;
      expect(st.pieces.map((p) => p.at)).toEqual(['left', 'bl', 'bottom']);
      expect(st.segs).toHaveLength(2);
      checkStrip(st, [[100, 100], [300, 500], [400, 1000], [200, 1250], [900, 1000], [1400, 1300]]);
      expect(toStrip(st, 60, 300)![1]).toBeGreaterThan(toStrip(st, 500, 300)![1]);
      expect(pctOnSeg(st, 0, ...mid((rects as Record<string, Rect>)[first]))![0]).toBeLessThan(20);
      expect(pctOnSeg(st, 1, ...mid((rects as Record<string, Rect>)[last]))![0]).toBeGreaterThan(80);
      // 不镜像：竖臂往下走 u 变大、往外（左）v 变大；横带往右 u 变大、往外（下）v 变大 —— 两处“前进方向 × 朝外”的手性相同
      const hand = (p: [number, number], fwd: [number, number], out: [number, number]) => {
        const o = toStrip(st, ...p)!, f = toStrip(st, p[0] + fwd[0], p[1] + fwd[1])!, w = toStrip(st, p[0] + out[0], p[1] + out[1])!;
        return Math.sign((f[0] - o[0]) * (w[1] - o[1]) - (f[1] - o[1]) * (w[0] - o[0])) * Math.sign(fwd[0] * out[1] - fwd[1] * out[0]);
      };
      expect(hand([300, 300], [0, 10], [-10, 0])).toBe(hand([900, 1000], [10, 0], [0, 10]));
    }
  });
  it('主版图：外圈 + 中圈绕内域闭合展开，四边地面朝外，首尾相接；内域交给中心图', () => {
    const st = m.boards.main.strip;
    expect(st.shape).toBe('ring');
    expect(st.closed).toBe(true);
    expect(st.hole).toEqual(MAIN_INNER);
    expect(st.pieces.map((p) => p.at)).toEqual(['top', 'tl', 'left', 'bl', 'bottom', 'br', 'right', 'tr']);
    expect(st.segs.length).toBeGreaterThanOrEqual(5);
    checkStrip(st, [[100, 100], [1200, 200], [2400, 900], [300, 800], [1200, 1500], [2400, 1600], [1990, 520], [500, 1190], [2470, 40]]);
    expect(stripRegion(st, st.len + 5)).toBe(0);
    // 四边地面朝外
    expect(toStrip(st, 1200, 60)![1]).toBeGreaterThan(toStrip(st, 1200, 400)![1]);
    expect(toStrip(st, 1200, 1640)![1]).toBeGreaterThan(toStrip(st, 1200, 1300)![1]);
    expect(toStrip(st, 50, 840)![1]).toBeGreaterThan(toStrip(st, 400, 840)![1]);
    expect(toStrip(st, 2450, 840)![1]).toBeGreaterThan(toStrip(st, 2100, 840)![1]);
    // 版图四个外角都在横条里
    for (const [x, y] of [[MAIN_CONTENT[0], MAIN_CONTENT[1]], [MAIN_CONTENT[2], MAIN_CONTENT[1]], [MAIN_CONTENT[0], MAIN_CONTENT[3]], [MAIN_CONTENT[2], MAIN_CONTENT[3]]]) expect(toStrip(st, x, y)![1]).toBeLessThanOrEqual(st.t + st.padBot);
    // 内域边上 v < 0（给中心图羽化），王冠在放射中心围成的小矩形里，横条不管
    expect(toStrip(st, 530, 840)![1]).toBeLessThan(0);
    expect(toStrip(st, 1250, 840)).toBeNull();
    // 弯回网格的横条坐标都在 [0, len] 里
    for (const [, q] of bendMesh(st, 2510, 1700, 60)) for (let i = 0; i < 8; i += 2) { expect(q[i]).toBeGreaterThanOrEqual(-1e-6); expect(q[i]).toBeLessThanOrEqual(st.len + 1e-6); }
    expect(Math.max(...unrollMesh(st, st.segs.length - 1, 0, 0, 60).map(([b]) => b[2]))).toBe(st.segW);
    // 跨圈：首段开头的地方，末段（跨过终点）也找得到
    const atStart = fromStrip(st, 60, 200);
    expect(pctOnSeg(st, 0, ...atStart)).not.toBeNull();
    expect(pctOnSeg(st, st.segs.length - 1, ...atStart)).not.toBeNull();
  });
  it('主版图外缘压缩按每个方向到外缘的实际距离：四边只拉长 1.4–1.6 倍（原来一刀切约 2.9 倍），外缘取样不进暗边，边和拐角接缝处连续', () => {
    const st = m.boards.main.strip;
    expect(st.content).toEqual(MAIN_CONTENT);
    const [hx0, hy0, hx1, hy1] = MAIN_INNER;
    // 四条边：到外缘的距离是常数
    const sideOf = (at: string) => st.pieces.findIndex((p) => p.kind === 'side' && p.at === at);
    expect(edgeV(st, st.pieces[sideOf('top')].u0 + 10, sideOf('top'))).toBe(hy0 - MAIN_CONTENT[1]);
    expect(edgeV(st, st.pieces[sideOf('right')].u0 + 10, sideOf('right'))).toBe(MAIN_CONTENT[2] - hx1);
    expect(edgeV(st, st.pieces[sideOf('bottom')].u0 + 10, sideOf('bottom'))).toBe(MAIN_CONTENT[3] - hy1);
    expect(edgeV(st, st.pieces[sideOf('left')].u0 + 10, sideOf('left'))).toBe(hx0 - MAIN_CONTENT[0]);
    // 拐角：外缘上的点换算回去，v 正好是那个方向的 edgeV
    for (const [x, y] of [[MAIN_CONTENT[0], MAIN_CONTENT[1]], [MAIN_CONTENT[0], 300], [400, MAIN_CONTENT[1]], [MAIN_CONTENT[2], MAIN_CONTENT[3]], [2200, MAIN_CONTENT[3]]] as [number, number][]) {
      const r = regionOf(st, x, y), [u, v] = toStrip(st, x, y, r)!;
      expect(st.pieces[r].kind).toBe('corner');
      expect(Math.abs(edgeV(st, u, r) - v), `${x},${y}`).toBeLessThan(1e-6);
    }
    // 边和拐角的分界上两边算出来一样（弯回不裂缝）
    for (let i = 0; i < st.pieces.length; i++) {
      const pc = st.pieces[i], prev = (i + st.pieces.length - 1) % st.pieces.length;
      expect(Math.abs(edgeV(st, pc.u0, i) - edgeV(st, st.pieces[prev].u0 + st.pieces[prev].len, prev)), pc.at).toBeLessThan(1e-6);
    }
    // 压缩：0.62 t 以内不动；外缘取样在 0.86 t（Codex 画的亮部到约 0.88–0.93 t）
    const [a, b] = RING_SQUASH;
    expect(ringSquash(st, a * st.t - 5, 400)).toBe(a * st.t - 5);
    expect(ringSquash(st, 484, 484)).toBeCloseTo(b * st.t, 6);
    expect(ringSquash(st, 634, 634)).toBeCloseTo(b * st.t, 6);
    // 四边外圈的径向拉伸：取样斜率的倒数
    for (const e of [484, 489, 499, 502]) expect(1 / ((ringSquash(st, e, e) - ringSquash(st, e - 50, e)) / 50)).toBeLessThan(1.6);
    // 弯回网格里版图外缘一圈都取样在 ≤ 0.86 t + padTop
    const mesh = bendMesh(st, 2510, 1700, 30);
    let maxV = 0;
    for (const [bx, q] of mesh) if (bx[0] >= MAIN_CONTENT[0] && bx[1] >= MAIN_CONTENT[1] && bx[2] <= MAIN_CONTENT[2] && bx[3] <= MAIN_CONTENT[3]) for (let i = 1; i < 8; i += 2) maxV = Math.max(maxV, q[i]);
    expect(maxV).toBeLessThanOrEqual(b * st.t + st.padTop + 1e-6);
    // 角落版图不受影响（没有 content，仍走 outerSquash）
    expect(m.boards.woodland.strip.content).toBeUndefined();
  });
  it('主版图中心图：16:9，盖住内域并留羽化余量', () => {
    const c = m.boards.main.center!;
    const [x0, y0, x1, y1] = c.rect;
    expect(Math.abs((x1 - x0) / (y1 - y0) - 16 / 9)).toBeLessThan(0.01);
    expect(x0).toBeLessThanOrEqual(MAIN_INNER[0] - c.feather);
    expect(y0).toBeLessThanOrEqual(MAIN_INNER[1] - c.feather);
    expect(x1).toBeGreaterThanOrEqual(MAIN_INNER[2] + c.feather);
    expect(y1).toBeGreaterThanOrEqual(MAIN_INNER[3] + c.feather);
    expect(c.feather / 2).toBeLessThanOrEqual(m.boards.main.strip.padTop);
  });
});

describe('其余版图的清单条目', () => {
  const by = (b: string) => m.items.filter((x) => x.board === b);
  it('城市 / 地下城 / 高地各 3 张候选 × 2 段，主版图 3 × n 段 + 3 张中心图；续画段带前一段参考', () => {
    for (const b of ['city', 'dungeon', 'highland', 'main']) {
      const n = m.boards[b].strip.segs.length;
      const items = by(b);
      expect(items.filter((x) => x.seg).length, b).toBe(3 * n);
      expect(items.filter((x) => x.kind === 'frame')).toHaveLength(0);
      for (const it of items.filter((x) => x.seg)) {
        expect(it.kind).toBe(it.seg === 1 ? 'seg1' : 'seg2');
        expect(it.ref![0]).toBe(`art-src/board-ref/${b}/strip-masked-${it.seg}.png`);
        expect(it.ref![1]).toBe(`art-src/board-ref/${b}/strip-layout-${it.seg}.png`);
        expect(it.ref!.length).toBe(it.seg === 1 ? 2 : 3);
        if (it.seg! > 1) expect(it.ref![2]).toBe(`art-src/board-ref/${b}/cont-${it.scene}${it.seg === 2 ? '' : `-${it.seg}`}.png`);
        expect(it.prompt).toMatch(/gravity points straight down/);
        expect(it.prompt).toMatch(/No text anywhere/);
        expect(it.prompt).toContain(`of ${n} of one long continuous`);
        expect(it.refNote).toMatch(/legend/i);
      }
      expect(new Set(items.map((x) => x.prompt)).size).toBe(items.length);
    }
    expect(by('main').filter((x) => x.kind === 'center').map((x) => x.id)).toEqual(SCENE_IDS.map((s) => `${s}-center`));
    expect(by('main').find((x) => x.kind === 'center')!.ref).toEqual(['art-src/board-ref/main/center-masked.png', 'art-src/board-ref/main/center-layout.png']);
  });
  it('闭合环：最后一段提示首尾相接，续画说明两头都已画好', () => {
    const n = m.boards.main.strip.segs.length;
    const last = by('main').find((x) => x.seg === n)!;
    expect(last.prompt).toMatch(/closed loop/);
    expect(last.refNote).toMatch(/left end of section 1/);
    expect(by('main').find((x) => x.seg === 2)!.refNote).not.toMatch(/where the loop closes/);
  });
  it('地标：特殊格子按位置出现在对应的段里，内域地标只进中心图', () => {
    const p = (b: string, re: RegExp) => by(b).filter((x) => x.scene === 'scene-a' && re.test(x.prompt)).map((x) => x.seg ?? 'center');
    expect(p('city', /the High Temple —/)).toEqual([2]);
    expect(p('city', /the Rogues' Guild —/)).toEqual([1]);
    expect(p('city', /the City Gate —/).length).toBeGreaterThan(0);
    expect(p('dungeon', /the Dungeon Entrance —/)).toEqual([1]);
    expect(p('dungeon', /the Treasure Chamber —/)).toEqual([2]);
    expect(p('highland', /the Highland Entrance —/)).toEqual([1]);
    expect(p('highland', /the Eyrie —/)).toEqual([2]);
    for (const name of ['the Village', 'the Chapel', 'the City', 'the Tavern', 'the Sentinel', 'the Portal of Power', "the Warlock's Cave", 'the Temple', 'the Castle']) expect(p('main', new RegExp(`${name} —`)).length, name).toBeGreaterThan(0);
    for (const name of ['the Crown of Command', "the Vampire's Tower", 'the Valley of Fire', 'Death']) expect(p('main', new RegExp(`${name} —`)), name).toEqual(['center']);
    // 中心图：王冠在画面正中附近
    const cp = by('main').find((x) => x.id === 'scene-a-center')!.prompt;
    const mm = cp.match(/the Crown of Command —[^(]*\(centred about (\d+)% from the left, (\d+)% from the top\)/)!;
    expect(Math.abs(Number(mm[1]) - 50)).toBeLessThan(8);
    expect(Math.abs(Number(mm[2]) - 50)).toBeLessThan(8);
  });
  it('文字框涂抹区：不越过有效范围，每格都碰到', () => {
    const all: [Rect[], Rect, Record<string, Rect>][] = [[cityMask(), CITY_CONTENT, CITY_RECTS], [dungeonMask(), DUNGEON_CONTENT, DUNGEON_RECTS], [highlandMask(), HIGHLAND_CONTENT, HIGHLAND_RECTS], [mainMask(), MAIN_CONTENT, MAIN_RECTS]];
    for (const [mask, content, rects] of all) {
      for (const r of mask) expect(inside(r, content)).toBe(true);
      for (const [id, r] of Object.entries(rects)) if (id !== 'crown') expect(mask.some((k) => overlap(k, r)), id).toBe(true);
    }
  });
  it('布局示意图：格子齐全，同一块版图里不同地形不撞色；主版图有河和中圈 / 内圈的路', () => {
    expect(m.boards.city.map.cells).toHaveLength(30);
    expect(m.boards.city.map.road.at(-1)).toEqual(m.boards.city.map.road[1]);
    expect(m.boards.dungeon.map.road).toHaveLength(30);
    expect(m.boards.main.map.cells).toHaveLength(49);
    expect(m.boards.main.map.lines!.map((l) => l.kind)).toEqual(['river', 'road', 'road', 'road']);
    expect(m.boards.main.clipContent).toBe(true);
    for (const b of Object.keys(m.boards)) {
      const kindsOf = new Map<string, Set<string>>();
      for (const it of m.items.filter((x) => x.board === b && x.refNote)) {
        const legend = it.refNote!.match(/Colour legend: (.*?)\. Put/)?.[1] ?? it.refNote!.match(/Colour legend: (.*?)\. Put/)?.[1];
        if (!legend) continue;
        for (const [, col, label] of legend.matchAll(/\((#[0-9a-f]{6})\) = ([^;]+)/g)) { if (!kindsOf.has(col)) kindsOf.set(col, new Set()); kindsOf.get(col)!.add(label); }
      }
      for (const [col, labels] of kindsOf) expect(labels.size, `${b} ${col}`).toBe(1);
    }
  });
});
