# 裁掉 AI 插画四周的白边 / 浅色边框：python3 -I trim.py <in.jpg> <out.png>
import sys
from PIL import Image, ImageStat

src, dst = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB')
w, h = im.size

def light(box):
    st = ImageStat.Stat(im.crop(box))
    return sum(st.mean) / 3 > 225 and max(st.stddev) < 28

l, t, r, b = 0, 0, w, h
lim = int(min(w, h) * 0.12)
while l < lim and light((l, t, l + 2, b)): l += 2
while r - l > w // 2 and w - r < lim and light((r - 2, t, r, b)): r -= 2
while t < lim and light((l, t, r, t + 2)): t += 2
while h - b < lim and light((l, b - 2, r, b)): b -= 2
if (l, t, r, b) != (0, 0, w, h):
    # 多切 1% 去掉边框残留，保持原宽高比
    pad = int(min(w, h) * 0.01)
    l, t, r, b = l + pad, t + pad, r - pad, b - pad
    cw, ch = r - l, b - t
    ratio = w / h
    if cw / ch > ratio:
        nw = int(ch * ratio); l += (cw - nw) // 2; r = l + nw
    else:
        nh = int(cw / ratio); t += (ch - nh) // 2; b = t + nh
    im = im.crop((l, t, r, b)).resize((w, h), Image.LANCZOS)
im.save(dst)
print('trimmed' if (l, t) != (0, 0) else 'ok')
