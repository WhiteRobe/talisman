#!/bin/sh
# sh scripts/perf/prep.sh <构建产物目录，如 dist/local> <临时托管目录>
# 复制一份构建产物，art 链到 public/art，在 index.html 的 <head> 最前面插入探针 probe.js（不改真实产物）
set -e
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../.." && pwd)
rm -rf "$2"
mkdir -p "$2"
for f in assets index.html sw.js icon.svg manifest.webmanifest; do cp -R "$1/$f" "$2/"; done
ln -s "$(cd "$root/public/art" && pwd -P)" "$2/art"
cp "$here/probe.js" "$2/probe.js"
sed -i.bak 's#<head>#<head><script src="/probe.js"></script>#' "$2/index.html"
rm -f "$2/index.html.bak"
