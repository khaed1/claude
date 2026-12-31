# Contact sheet of rendered frames: python3 scripts/sheet.py out.jpg plates-dir shot:f,f,f ...
import sys, glob
from PIL import Image
o, d, W = sys.argv[1], sys.argv[2], 330; rows = []
for a in sys.argv[3:]:
    s, fs = a.split(':'); im = []
    for f in map(int, fs.split(',')):
        for g in glob.glob(f'{d}/{s}@*'):
            b = int(g.split('@')[1]); l = sorted(glob.glob(g + '/*.jpeg'))
            if b <= f < b + len(l): im.append(Image.open(l[f - b]).resize((W, W * 16 // 9)))
    rows.append(im)
s = Image.new('RGB', (W * max(map(len, rows)), W * 16 // 9 * len(rows)))
for y, r in enumerate(rows):
    for x, m in enumerate(r): s.paste(m, (W * x, W * 16 // 9 * y))
s.save(o, quality=88)
