#!/bin/sh
# sh scripts/perf/bench.sh <标签> [输出文件]
# 前提：5190 端口上托管着 prep.sh 准备好的目录（如 python3 -m http.server 5190 --directory <目录>），agent-browser 已打开浏览器。
# 每一项都在新的隔离上下文里跑（冷缓存）。指标说明见 docs/PERF.md
here=$(cd "$(dirname "$0")" && pwd)
W=$(agent-browser get cdp-url)
U=http://127.0.0.1:5190
P=base,dungeon,city,highland,woodland
run() { node "$here/cdp.mjs" "$W" "$@"; }
{
echo "== $1 首页（CPU 4x，10 Mbps / 40ms）"
for i in 1 2 3; do run "$U/?probe=home" 4 60000 net; done
echo "== $1 首页（不限速）"
for i in 1 2; do run "$U/?probe=home" 1 60000; done
echo "== $1 对局：基础版（CPU 4x）"
for i in 1 2; do run "$U/?probe=game&packs=base" 4 90000; done
echo "== $1 对局：全景（四块角落扩展，CPU 4x，首页停 1.5 秒后进）"
for i in 1 2 3; do run "$U/?probe=game&packs=$P" 4 90000; done
echo "== $1 对局：全景，首页一加载完立刻进（CPU 4x）"
for i in 1 2 3; do run "$U/?probe=game&wait=0&packs=$P" 4 90000; done
} 2>&1 | tee "${2:-/tmp/talisman-perf-$1.txt}"
