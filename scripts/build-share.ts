/**
 * 静态托管版：只有前端，放到子目录里的静态托管上（share-u 这类），没有服务器。
 * - 单机冒险、新手引导、图鉴、规则、设置、外观都能用；登录、在线对局、排行榜、商店、云端成就用不了（接口直接报错，见 src/client/api.ts）
 * - 资源地址全部改成相对路径（./art/…）：页面在哪个子目录下都能打开。路由用的是 #/…，页面地址不变，相对路径始终指到站点目录里
 * - 不带离线缓存（sw.js、art-rev.json）：它们是按根路径写的
 *
 * 用法：npm run build:share，产物在 dist/share；再 share-u push dist/share --name talisman
 */
import { readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const OUT = 'dist/share';

const r = spawnSync('npx', ['vite', 'build'], {
  stdio: 'inherit',
  env: { ...process.env, TALISMAN_LOCAL: '1', TALISMAN_BASE: './', TALISMAN_OUT: OUT, VITE_NO_SERVER: '1' },
});
if (r.status !== 0) process.exit(r.status ?? 1);

const walk = (d: string): string[] =>
  readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

/** 以 /art/ 开头的地址（带引号、反引号或 css 的 url( 前缀）改成相对路径 */
const ABS = /(["'`(])\/art\//g;
const rel = (s: string) => s.replace(ABS, '$1./art/');

for (const p of walk(OUT)) {
  if (/\.(js|css)$/.test(p)) writeFileSync(p, rel(readFileSync(p, 'utf8')));
  else if (p.endsWith('manifest.webmanifest')) {
    // 添加到主屏幕后的图标和启动地址也要跟着站点目录走
    writeFileSync(
      p,
      rel(readFileSync(p, 'utf8'))
        .replace('"start_url": "/"', '"start_url": "./"')
        .replace(/"\/(icon[^"]+)"/g, '"./$1"'),
    );
  }
}
for (const f of ['sw.js', 'art-rev.json']) rmSync(join(OUT, f), { force: true });

// 查漏：产物里不能再有指向根目录的图片地址
const left = walk(OUT)
  .filter((p) => /\.(js|css|html|webmanifest)$/.test(p))
  .flatMap((p) => readFileSync(p, 'utf8').split('\n').filter((l) => ABS.test(l)).map(() => p));
if (left.length) {
  console.error('还有指向根目录的图片地址：' + [...new Set(left)].join(', '));
  process.exit(1);
}
console.log(`静态托管版已构建：${OUT}`);
