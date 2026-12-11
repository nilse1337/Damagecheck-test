import sys, glob; sys.path.insert(0, '/home/claude/train')
from evalocr import run
held = ['staff', 'hat', 'shoes', 'overall']
fs = [f for f in sorted(glob.glob('/home/claude/work/tt/*')) if '_full' not in f and any(f.split('/')[-1].startswith(h) for h in held)]
for m, d in [('eng', '/usr/share/tesseract-ocr/5/tessdata'), ('mscw', '/home/claude/train/td')]:
    c, per = run(m, d, fs); print(m, round(c, 2), 'over', len(per))
    if len(sys.argv) > 1: print(per)
