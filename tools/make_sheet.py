# キャラの絵と名前の一覧を「キャラ一覧」フォルダに書き出す: py tools/make_sheet.py units.json
import json, os, re, sys
from PIL import Image, ImageDraw, ImageFont
U = json.load(open(sys.argv[1], encoding='utf8')); NO = 'kozaru tsunamayo jakenne rokupc saboten aripoke aminsuke nakamoto baachau unago urupc pakaan sutomo ikoan tamori amaryllis jun3 madara darashinai hanabishi saruniki kagirepu akujiking tsuwa dorapa unchiking chinzaburo'.split(); U.sort(key=lambda u: NO.index(u[0]) if u[0] in NO else 99); OUT = 'キャラ一覧'; os.makedirs(OUT, exist_ok=True)
ASSET = {'hanabishi', 'ikoan', 'nakamoto', 'saruniki', 'tamori', 'dorapa'}
F = lambda s, b=1: ImageFont.truetype('C:/Windows/Fonts/BIZ-UDGothic%s.ttc' % 'RB'[b], s, index=1)
COL = [0, '#8d8d99', '#4a9c57', '#3f78c9', '#9a4fd0', '#d99a1e']
W, H, G, N = 330, 292, 14, 6
rows = -(-len(U) // N); S = Image.new('RGB', (G + N * (W + G), 84 + rows * (H + G)), '#2b1d3b'); d = ImageDraw.Draw(S)
d.text((G + 4, 22), 'ナス畑タクティクス キャラ一覧', font=F(34), fill='#fff'); d.text((640, 34), '左: 通常 / 右: スキル   ★ = 素材集の絵(ほかは今回描いたもの)', font=F(20, 0), fill='#cbbbe0')
for k, (id, name, cost, tr) in enumerate(U):
    x, y = G + k % N * (W + G), 84 + k // N * (H + G)
    d.rounded_rectangle((x, y, x + W, y + H), 10, fill='#f6ecd2'); d.rounded_rectangle((x, y, x + W, y + 44), 10, fill=COL[cost]); d.rectangle((x, y + 30, x + W, y + 44), fill=COL[cost])
    d.text((x + 10, y + 10), f'{k + 1}. {name}' + (' ★' if id in ASSET else ''), font=F(21), fill='#fff'); d.text((x + W - 12, y + 12), f'{cost}', font=F(20), fill='#fff', anchor='ra')
    for p, dx in (('idle', 5), ('cast', 167)):
        im = Image.open(f'img/{id}_{p}.png').convert('RGBA').resize((160, 160), Image.LANCZOS if 0 else Image.NEAREST); S.paste(im, (x + dx, y + 56), im)
    d.text((x + W / 2, y + 232), '・'.join(tr[:2]), font=F(15, 0), fill='#4a3a5c', anchor='ma'); d.text((x + W / 2, y + 256), '・'.join(tr[2:]), font=F(15, 0), fill='#4a3a5c', anchor='ma')
    Image.open(f'img/{id}_idle.png').convert('RGBA').resize((512, 512), Image.NEAREST).save(f'{OUT}/{k + 1:02d}_{re.sub(chr(92) + "W", "", name)}.png')
S.save(f'{OUT}/00_一覧.png'); print(S.size, len(U))
