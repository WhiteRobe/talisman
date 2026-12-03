---
name: codex-artgen
description: 用本机 Codex CLI 的生图功能批量生成美术资源（卡牌插画、角色立绘、版图贴图、图标等）。输入是提示词清单（JSON）或单条提示词；画风、负面提示、画幅、输出格式与尺寸、缩略图、并行度、批大小、模型等都可配置；支持断点续画、额度用尽自动停止并报告重置时间。当用户要求“用 Codex 画图 / 生成美术资源 / 批量出图 / 补齐插画”时使用。
---

# codex-artgen：用 Codex CLI 批量生成美术资源

脚本：`scripts/codex-artgen.mjs`（Node 18+，无第三方依赖）。它把条目分批，每批开一个 `codex exec` 会话，让 Codex 用自带的生图工具一次画几张并存成 PNG，再按需要裁边、转码、缩放、出缩略图。

## 前置条件
- 已安装并登录 `codex` CLI（`codex --version`；`codex features list` 里 `image_generation` 为 true）。
- 转码工具任选其一：`cwebp`（输出 webp）、macOS 自带 `sips`、或 `python3` + Pillow。`--trim-white` 需要 python3 + Pillow。

## 输入
**清单 JSON**（`--manifest`）：
```json
{
  "style": "可选：通用画风，脚本会拼到每条提示词前面",
  "items": [
    { "id": "wild_boar", "kind": "cards", "prompt": "A huge wild boar charging through a misty forest", "aspect": "4:3" },
    { "id": "wizard", "kind": "characters", "prompt": "...", "w": 768, "h": 1024 },
    { "id": "logo", "prompt": "...", "out": "public/img/logo" },
    { "id": "chapel", "kind": "board", "prompt": "...", "ref": "art-src/ref/chapel.png" }
  ]
}
```
- `id`：文件名（不含扩展名），必填；`prompt`：画面描述，必填。
- `kind`：分类，输出放到 `<out-dir>/<kind>/`，也可以按 kind 设不同尺寸。
- `aspect`（`4:3` `3:4` `1:1` `16:9` `9:16`）或 `w`/`h`（自动换算横 / 竖 / 方）。
- `out`：单独指定输出路径（不含扩展名），优先于 out-dir/kind。
- `ref`：参考图路径（相对当前目录，可以是数组）。生成时用 `codex exec -i <图片>` 附给 Codex，提示词要求：照参考图的构图和关键地标画，但画风统一成 `style` 描述的本项目画风，参考图里的文字、文字框、边框一律不照抄，新图里不能有任何文字。适合“重绘原版素材”（例如按原版格子重画版图）。文件不存在时提示并按无参考图画。
- `refNote`：可选，替换默认的参考图说明。`{1}`、`{2}`… 换成“第几张附件（工作目录里的副本名）”，适合多张参考图各有用途（例如一张是原图、一张是色块布局图）。一批里带参考图的条目都有自己的 `refNote` 时，不再加“只参考构图、别学画风”的总说明，以各条说明为准——适合“画同一个人物”（例如按角色卡面画立牌、按原卡面画替换立绘）。

**单张**：`--prompt "..." --id name`（可加 `--ref a.png[,b.png]`）。

## 参数（全部可选，`--help` 查看）
| 分组 | 参数 | 说明 |
|---|---|---|
| 画风 | `--style "<文字>"` / `--style-file f` | 通用画风；不给就用清单里的 `style` |
| | `--style-mode prepend\|append\|none` | 画风拼在前 / 后 / 不拼（提示词已含画风时自动跳过） |
| | `--negative "<文字>"` | 追加禁止项，默认 `no text, no letters, no border, no watermark` |
| | `--aspect 4:3` | 默认画幅 |
| | `--extra "<文字>"` | 给 Codex 的额外统一要求（配色、光照、构图…） |
| | `--ref a.png[,b.png]` | 单张模式的参考图（清单里用条目的 `ref`），经 `codex exec -i` 附上，照构图和地标重画、不抄文字 |
| 输出 | `--out-dir dir` | 输出根目录（默认 `./art-out`） |
| | `--raw-dir dir` | 原图 PNG 保存处（默认 `<out-dir>/_raw`） |
| | `--format webp\|png\|jpg\|raw` | 输出格式（默认 webp） |
| | `--width px` / `--kind-width a:512,b:480` | 输出宽度（等比） |
| | `--thumb-width px` / `--kind-thumb a:160,b:200` | 缩略图 `<id>.t.<ext>` |
| | `--quality 80` / `--trim-white` | 压缩质量；裁掉四周纯色边 |
| 调度 | `--jobs 3` `--batch 6` | 并行会话数、每会话张数 |
| | `--limit N` `--only kind` `--ids a,b` `--force` | 只处理一部分；强制重画 |
| | `--force-before <ISO 时间>` | 配合 `--force`：只重画输出早于这个时间的条目，强制重画被额度打断后重跑不会重复画 |
| | `--model name` `--codex-args "..."` `--timeout-min 30` | 透传给 codex exec |
| | `--after "<命令>"` | 结束后执行（如刷新资源清单） |
| | `--dry-run` | 只看分批计划 |

## 工作流程
1. 先问清楚（或从项目里找）：要画哪些东西、画风参考、尺寸与格式、放到哪里。画风最好写成一段固定的英文描述，所有条目共用，保证统一。
2. 写清单 JSON（或复用项目已有的提示词文件）。
3. 先 `--limit 2 --jobs 1` 试画两张，用 Read 看图确认画风；不满意就改 `--style` / `--extra` 再试（`--force --ids` 重画指定条目）。
4. 正式跑：`nohup node <skill>/scripts/codex-artgen.mjs --manifest m.json ... > /tmp/artgen.log 2>&1 &`，后台运行，定期看日志。
5. 退出码 3 = Codex 额度用尽，日志最后一行有重置时间；重置后用同样的命令重跑即可（已画好的会跳过）。可以用定时任务在重置后自动续画。

## 经验
- 每张图约消耗 3–4 万 Codex token，单张约 40 秒；4 路并行、每批 6 张时一小时约 300 张，直到额度用尽。
- 必须关闭 codex 的 stdin（脚本已处理），否则 `codex exec` 会一直等管道输入而卡住。
- 生成的 PNG 约 1448×1086（4:3），网页里显示时建议压成 webp、宽 480–512，另出 160–200 宽的缩略图。
- 画风统一靠同一段画风描述 + `--extra`；Codex 偶尔会画进文字，可在 `--negative` 里强调。
- 带参考图时，参考图里如果印着文字（原版扫描的规则框等），最好先裁掉再给，Codex 比较容易照抄；参考图太小（两三百像素）时先放大，否则它看不清地标。带参考图的批次建议 `--batch` 小一点（3–4），每张图都要对上自己的附件。

## 示例
```bash
# 圣符国度：补齐卡牌与角色插画
node .agents/skills/codex-artgen/scripts/codex-artgen.mjs \
  --manifest scripts/artgen/prompts.json --out-dir public/art --raw-dir art-src \
  --format webp --quality 74 --kind-width characters:512,cards:480 --kind-thumb characters:160,cards:200 \
  --trim-white --jobs 4 --batch 6 --after "npx tsx scripts/art-manifest.ts"

# 单张图标
node .agents/skills/codex-artgen/scripts/codex-artgen.mjs --id sword_icon --prompt "A gilded sword icon on dark leather" \
  --style "hand-painted fantasy UI icon" --aspect 1:1 --format png --width 256 --out-dir public/icons
```
