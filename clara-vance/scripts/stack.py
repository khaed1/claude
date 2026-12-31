# Stacks snapshots of different widths: python3 scripts/stack.py out.jpg width a.jpg b.jpg ...
import sys
from PIL import Image
o, w, fs = sys.argv[1], int(sys.argv[2]), [Image.open(f) for f in sys.argv[3:]]
W = max(i.width for i in fs); s = Image.new('RGB', (W, sum(i.height for i in fs))); y = 0
for i in fs: s.paste(i, (0, y)); y += i.height
s.resize((w, s.height * w // W)).save(o, quality=90)
