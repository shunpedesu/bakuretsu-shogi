"""承認済みの一覧画像（chars/reference/lineup_master.png）から、15体を3コマの横長画像に切り出す。
歩は高解像度の原画（fu_master.png）を使う。背景の白（外枠とつながった部分）は透明にする。
使い方: python tools/slice_lineup.py  → chars/<名前>.webp を作る"""
import sys, os
from collections import deque
import numpy as np
from PIL import Image
R = os.path.join(os.path.dirname(__file__), '..')
src = Image.open(os.path.join(R, 'chars/reference/lineup_master.png')).convert('RGB')
A = np.array(src)
NAMES = ['fu', 'tokin', 'kyo', 'narikyo', 'kei', 'narikei', 'gin', 'narigin', 'kin', 'kaku', 'ryuma', 'hisha', 'ryuo', 'gyoku', 'kaya']

def bounds(mask_line, n):
    """区切り線（暗い列/行の塊）から n 個の区間を返す"""
    idx = np.where(mask_line)[0]
    groups, cur = [], [idx[0]]
    for i in idx[1:]:
        if i - cur[-1] <= 2: cur.append(i)
        else: groups.append(cur); cur = [i]
    groups.append(cur)
    cuts = [0] + [g[len(g) // 2] for g in groups] + [len(mask_line)]
    assert len(cuts) - 1 == n, (len(cuts) - 1, n)
    return [(cuts[k] + 3, cuts[k + 1] - 3) for k in range(n)]

g = A.mean(axis=2)
cols = bounds((g < 200).mean(axis=0) > 0.85, 5)
rows = bounds((g < 200).mean(axis=1) > 0.85, 3)

def frames_of(cell):
    """セル内の3コマを、白い縦の隙間で分ける"""
    gg = cell.mean(axis=2); white = (gg > 245).mean(axis=0) > 0.97
    W = cell.shape[1]; best = []
    for target in (W / 3, 2 * W / 3):
        lo, hi = int(target - W * .12), int(target + W * .12)
        runs, s = [], None
        for x in range(lo, hi):
            if white[x] and s is None: s = x
            if (not white[x] or x == hi - 1) and s is not None: runs.append((s, x)); s = None
        if runs: a, b = max(runs, key=lambda r: r[1] - r[0]); best.append((a + b) // 2)
        else: best.append(int(target))
    xs = [0] + best + [W]
    return [cell[:, xs[k]:xs[k + 1]] for k in range(3)]

def transparent(fr):
    """外枠とつながった白を透明に"""
    h, w = fr.shape[:2]; white = fr.mean(axis=2) > 238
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
    rgba = np.dstack([fr, np.where(seen, 0, 255).astype(np.uint8)])
    return rgba

def main_span(fr):
    """コマの中で、いちばん幅の広い絵のかたまり（列）だけを残す。隣のコマの切れ端を落とす"""
    ink = (fr.mean(axis=2) < 235).sum(axis=0) > 2
    runs, s, gap = [], None, 0
    for x, v in enumerate(ink):
        if v:
            if s is None: s = x
            gap = 0; e = x
        elif s is not None:
            gap += 1
            if gap > 1: runs.append((s, e)); s = None; gap = 0
    if s is not None: runs.append((s, e))
    if not runs: return fr
    a, b = max(runs, key=lambda r: r[1] - r[0])
    return fr[:, max(0, a - 2):b + 3]

def strip(frames, fw, fh):
    out = Image.new('RGBA', (fw * 3, fh), (0, 0, 0, 0))
    for k, f in enumerate(frames):
        im = Image.fromarray(transparent(main_span(f)), 'RGBA')
        sc = min(fw / im.width, fh / im.height); im = im.resize((max(1, int(im.width * sc)), max(1, int(im.height * sc))), Image.LANCZOS)
        out.paste(im, (k * fw + (fw - im.width) // 2, fh - im.height), im)
    return out

os.makedirs(os.path.join(R, 'chars'), exist_ok=True)
k = 0
for (r0, r1) in rows:
    for (c0, c1) in cols:
        name = NAMES[k]; k += 1
        frs = frames_of(A[r0:r1, c0:c1])
        strip(frs, 240, 330).save(os.path.join(R, 'chars', name + '.webp'), quality=86, method=6)
# 歩の高解像度原画（fu_master.png）は reference に保管したまま。体の白が背景とつながるため、一覧からの切り出しにそろえる
print('15体を書き出しました')
