"""顔としぐさの一覧（chars/reference/lineup-faces-v3.png、3段×5列・1体1コマ）から15体を切り出す。
外枠とつながった白を透明にし、chars/<名前>.webp に書き出す。使い方: python tools/slice_v3.py"""
import os
from collections import deque
import numpy as np
from PIL import Image
R = os.path.join(os.path.dirname(__file__), '..')
A = np.array(Image.open(os.path.join(R, 'chars/reference/lineup-faces-v3.png')).convert('RGB'))
ORDER = ['fu', 'tokin', 'kyo', 'narikyo', 'kei', 'narikei', 'gin', 'narigin', 'kin', 'kaku', 'ryuma', 'hisha', 'ryuo', 'gyoku', 'kaya']
g = A.mean(axis=2)
def cuts(dark_ratio, n):
    """均等割りの位置の近く（±6%）で、いちばん暗い線を区切りとみなす"""
    L = len(dark_ratio); c = [0]
    for k in range(1, n):
        t = int(L * k / n); w = int(L * .06)
        c.append(t - w + int(np.argmax(dark_ratio[t - w:t + w])))
    c.append(L)
    return [(c[k] + 5, c[k + 1] - 5) for k in range(n)]
rows = cuts((g < 140).mean(axis=1), 3)
def transparent(fr):
    h, w = fr.shape[:2]; white = fr.mean(axis=2) > 236
    seen = np.zeros((h, w), bool); q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if white[y, x] and not seen[y, x]: seen[y, x] = True; q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if white[y, x] and not seen[y, x]: seen[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and white[ny, nx] and not seen[ny, nx]: seen[ny, nx] = True; q.append((ny, nx))
    return np.dstack([fr, np.where(seen, 0, 255).astype(np.uint8)])
k = 0
for (r0, r1) in rows:
    band = g[r0:r1]
    cols = cuts((band < 140).mean(axis=0), 5)
    for (c0, c1) in cols:
        im = Image.fromarray(transparent(A[r0:r1, c0:c1]), 'RGBA')
        bb = im.getchannel('A').getbbox(); im = im.crop(bb)
        S = 360; sc = min(S / im.width, S / im.height); im = im.resize((int(im.width * sc), int(im.height * sc)), Image.LANCZOS)
        out = Image.new('RGBA', (S, S), (0, 0, 0, 0)); out.paste(im, ((S - im.width) // 2, S - im.height), im)
        out.save(os.path.join(R, 'chars', ORDER[k] + '.webp'), quality=88, method=6); k += 1
print('15体を書き出しました（1体1コマ）')
