"""App Store 用スクリーンショット（6.9インチ 1320×2868）に見出しをつけて store/ に書き出す。
入力は /tmp/s1.png〜s5.png（Playwright で 440×956・3倍で撮ったもの）。使い方: python tools/make_store_shots.py"""
from PIL import Image, ImageDraw, ImageFont
import math, os
R = os.path.join(os.path.dirname(__file__), '..')
W, H = 1320, 2868
F = '/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc'
CAPS = [('好手ほど、爆裂する。', '毎日10分、駒の精と初段へ'), ('今日やることが、すぐわかる', '目標にあわせて稽古を自動で組み立て'), ('15級から初段まで一本道', '67の関所をこえるたびに昇級'), ('実戦の決め手を体で覚える', '詰将棋・次の一手 約3,800問'), ('成らせて、出会う', '15体の駒の精を図鑑にあつめよう')]
def fit(d, t, size, maxw):
    while True:
        f = ImageFont.truetype(F, size, index=0)
        if d.textlength(t, font=f) <= maxw or size < 40: return f
        size -= 4
for i, (c1, c2) in enumerate(CAPS, 1):
    bg = Image.new('RGB', (W, H), (22, 10, 5)); d = ImageDraw.Draw(bg)
    cx, cy = W / 2, 620
    for k in range(48):
        a0 = k * 2 * math.pi / 48; a1 = a0 + math.pi / 48 * .5
        d.polygon([(cx, cy), (cx + 4000 * math.cos(a0), cy + 4000 * math.sin(a0)), (cx + 4000 * math.cos(a1), cy + 4000 * math.sin(a1))], fill=(60, 22, 8))
    for (t, size, y, col) in [(c1, 112, 170, (255, 236, 204)), (c2, 58, 340, (255, 170, 60))]:
        f = fit(d, t, size, W - 120); w = d.textlength(t, font=f); x = (W - w) / 2
        d.text((x + 6, y + 6), t, font=f, fill=(255, 74, 23)); d.text((x, y), t, font=f, fill=col)
    sc = Image.open(f'/tmp/s{i}.png').convert('RGB')
    sw = int(W * 0.82); sh = int(sc.height * sw / sc.width); sc = sc.resize((sw, sh), Image.LANCZOS)
    top = 480; maxh = H - top - 80
    if sh > maxh: sc = sc.crop((0, 0, sw, maxh)); sh = maxh
    x = (W - sw) // 2
    d.rounded_rectangle([x - 14, top - 14, x + sw + 14, top + sh + 14], radius=40, fill=(255, 236, 204))
    m = Image.new('L', (sw, sh), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, sw, sh], radius=30, fill=255)
    bg.paste(sc, (x, top), m)
    os.makedirs(os.path.join(R, 'store'), exist_ok=True)
    bg.save(os.path.join(R, 'store', f'ios_6.9_{i}.png'))
print('store/ に5枚')
