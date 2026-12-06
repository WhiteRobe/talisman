// 版图下面的“桌面”：深色木纹桌板 + （全景时）一块垫在版图下的皮革桌垫 + 灯光暗角 + 每块版图的投影，
// 让拼起来的几块版图像摆在桌上，版图之间的缝、两侧空出来的地方不再是一块素色。
// 全部用 SVG 渐变和几条矢量木纹画（不用滤镜、不用大图），跟着镜头一起平移缩放；图案只算一次。
type Rect = [number, number, number, number];

/** 简单的可复现随机数（木纹每次长一样） */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const PW = 1600, PH = 560; // 一块图案：两条木板，每条 280 高，接缝错开
/** 木纹：顺着木板方向的长曲线，深浅两种 */
const GRAIN = (() => {
  const r = rng(7);
  const dark: string[] = [], light: string[] = [];
  for (let row = 0; row < 2; row++) {
    const y0 = row * 280;
    for (let i = 0; i < 16; i++) {
      const y = y0 + 12 + r() * 256;
      const a = 4 + r() * 10, ph = r() * PW;
      // 三段三次曲线横贯一整块，首尾同高，图案平铺时木纹接得上
      const pts = [0, PW / 3, (2 * PW) / 3, PW].map((x, k) => [x, y + (k === 0 || k === 3 ? 0 : Math.sin((x + ph) / 260) * a)]);
      let d = `M${pts[0][0]},${pts[0][1].toFixed(1)}`;
      for (let k = 1; k < 4; k++) {
        const [x0, yA] = pts[k - 1], [x1, yB] = pts[k];
        d += ` C${(x0 + (x1 - x0) / 3).toFixed(0)},${(yA + (r() - 0.5) * a).toFixed(1)} ${(x0 + (2 * (x1 - x0)) / 3).toFixed(0)},${(yB + (r() - 0.5) * a).toFixed(1)} ${x1},${yB.toFixed(1)}`;
      }
      (i % 3 === 0 ? light : dark).push(d);
    }
    // 几个木节：扁椭圆的同心圈
    for (let k = 0; k < 2; k++) {
      const cx = 120 + r() * (PW - 240), cy = y0 + 60 + r() * 160, rx = 26 + r() * 30;
      for (let j = 0; j < 3; j++) dark.push(`M${(cx - rx - j * 10).toFixed(0)},${cy.toFixed(0)} a${rx + j * 10},${(rx + j * 10) * 0.32} 0 1 0 ${(2 * (rx + j * 10)).toFixed(0)},0 a${rx + j * 10},${(rx + j * 10) * 0.32} 0 1 0 ${(-2 * (rx + j * 10)).toFixed(0)},0`);
    }
  }
  return { dark: dark.join(' '), light: light.join(' ') };
})();

/** 材质位图平铺一块的边长（画布坐标） */
const TEX = 900;

export function TableTop({ w, h, mat, boards = [], tex }: {
  w: number; h: number;
  /** 桌面材质（装扮 → 桌面）：无缝平铺的位图；缺省是手绘胡桃木板 */
  tex?: string;
  /** 全景：版图下垫一块皮革桌垫，盖住各块版图之间的缝 */
  mat?: boolean;
  /** 要投影的格子外框（画布坐标），合起来是版图轮廓 */
  boards?: Rect[];
}) {
  // 桌面铺得比版图大很多：镜头拉远、视口比版图宽时，留边也是桌面
  const ext = Math.max(w, h) * 1.5;
  const pad = Math.min(w, h) * 0.035;
  return (
    <g class="tabletop" pointer-events="none">
      <defs>
        <linearGradient id="tt-plank" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#3e2615" /><stop offset=".22" stop-color="#4b2f19" /><stop offset=".5" stop-color="#3b2414" />
          <stop offset=".78" stop-color="#462b17" /><stop offset="1" stop-color="#341f10" />
        </linearGradient>
        <pattern id="tt-wood" width={PW} height={PH} patternUnits="userSpaceOnUse">
          <rect width={PW} height="280" fill="url(#tt-plank)" />
          <rect y="280" width={PW} height="280" fill="url(#tt-plank)" opacity=".92" />
          <path d={GRAIN.dark} fill="none" stroke="#1c0f07" stroke-width="2.4" opacity=".32" />
          <path d={GRAIN.light} fill="none" stroke="#8a5c34" stroke-width="3" opacity=".16" />
          {/* 木板接缝：一道暗缝 + 上沿一线高光；两条板的横向接头错开 */}
          <rect y="277" width={PW} height="4" fill="#160b05" opacity=".85" /><rect y="281" width={PW} height="1.5" fill="#7a5230" opacity=".35" />
          <rect y={PH - 3} width={PW} height="3" fill="#160b05" opacity=".85" /><rect y="0" width={PW} height="1.5" fill="#7a5230" opacity=".35" />
          <rect x="560" width="4" height="278" fill="#160b05" opacity=".8" /><rect x="1240" y="280" width="4" height="278" fill="#160b05" opacity=".8" />
        </pattern>
        {/* 灯光：版图中间亮、往外慢慢暗下去（桌面上的暗角） */}
        <radialGradient id="tt-lamp" gradientUnits="userSpaceOnUse" cx={w / 2} cy={h / 2} r={Math.max(w, h) * 0.95}>
          <stop offset="0" stop-color="#ffcf8a" stop-opacity=".10" />
          <stop offset=".45" stop-color="#000" stop-opacity="0" />
          <stop offset=".8" stop-color="#000" stop-opacity=".45" />
          <stop offset="1" stop-color="#000" stop-opacity=".72" />
        </radialGradient>
        {/* 皮革桌垫：中间略亮，边缘压暗 */}
        <radialGradient id="tt-mat" gradientUnits="userSpaceOnUse" cx={w / 2} cy={h / 2} r={Math.max(w, h) * 0.62}>
          <stop offset="0" stop-color="#4a3424" /><stop offset=".7" stop-color="#36251a" /><stop offset="1" stop-color="#271a11" />
        </radialGradient>
        <pattern id="tt-weave" width="14" height="14" patternUnits="userSpaceOnUse">
          <path d="M0,14 L14,0 M-3,3 L3,-3 M11,17 L17,11" stroke="#000" stroke-width="1.6" opacity=".12" />
          <path d="M0,0 L14,14" stroke="#c89a64" stroke-width="1" opacity=".05" />
        </pattern>
      </defs>
      {tex && <pattern id="tt-tex" width={TEX} height={TEX} patternUnits="userSpaceOnUse"><image href={tex} width={TEX} height={TEX} preserveAspectRatio="none" /></pattern>}
      <rect x={-ext} y={-ext} width={w + 2 * ext} height={h + 2 * ext} fill={tex ? 'url(#tt-tex)' : 'url(#tt-wood)'} />
      {/* 材质位图统一压暗一层：大理石、浅橡木这类亮色桌面不抢版图 */}
      {tex && <rect x={-ext} y={-ext} width={w + 2 * ext} height={h + 2 * ext} fill="#120a04" opacity=".38" />}
      <rect x={-ext} y={-ext} width={w + 2 * ext} height={h + 2 * ext} fill="url(#tt-lamp)" />
      {mat && <>
        {/* 桌垫的投影：几层半透明的圆角框叠出软边（不用模糊滤镜，缩放时不用重算） */}
        {[3, 2, 1].map((k) => <rect x={-pad - k * 10 + 14} y={-pad - k * 10 + 22} width={w + 2 * pad + k * 20} height={h + 2 * pad + k * 20} rx={34 + k * 10} fill="#000" opacity={0.1 + (3 - k) * 0.06} />)}
        <rect x={-pad} y={-pad} width={w + 2 * pad} height={h + 2 * pad} rx="34" fill="url(#tt-mat)" />
        <rect x={-pad} y={-pad} width={w + 2 * pad} height={h + 2 * pad} rx="34" fill="url(#tt-weave)" />
        {/* 桌垫缝线 */}
        <rect x={-pad + 16} y={-pad + 16} width={w + 2 * pad - 32} height={h + 2 * pad - 32} rx="22" fill="none" stroke="#b8905a" stroke-width="3" stroke-dasharray="14 10" opacity=".28" />
        <rect x={-pad + 1.5} y={-pad + 1.5} width={w + 2 * pad - 3} height={h + 2 * pad - 3} rx="33" fill="none" stroke="#0e0804" stroke-width="3" opacity=".7" />
      </>}
      {/* 版图投影：每个格子一块，往右下偏一点；同一层的格子画在一个组里整体半透明（重叠处不会更黑），三层叠出软边 */}
      {boards.length > 0 && [26, 14, 6].map((k, i) => (
        <g fill="#000" opacity={[0.14, 0.2, 0.3][i]}>
          {boards.map((b) => <rect x={b[0] - k / 2 + 10} y={b[1] - k / 2 + 16} width={b[2] - b[0] + k} height={b[3] - b[1] + k} rx={6 + k / 2} />)}
        </g>
      ))}
    </g>
  );
}
