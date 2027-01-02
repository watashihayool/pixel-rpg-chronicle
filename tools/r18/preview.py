# -*- coding: utf-8 -*-
"""라운드 18 킹 슬라임 미리보기 — 프레임을 보스방 배경색(남보라) 위에 확대해 PNG 로 저장."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from r18lib import Spr
from king_pal import make_pal
from PIL import Image, ImageDraw, ImageFont

PALS = make_pal()
PAL = PALS['k']
BGC = (47, 30, 71, 255)         # 보스방 남보라 석조 대표색
FX, FY = 128, 136               # 대형 프레임 크기
AX, AY = 64, 128                # 대형 기준점
MX, MY = 44, 40                 # 미니 프레임 크기
MAX, MAY = 22, 38               # 미니 기준점


def frame_img(spr, pal=None, scale=4, bg=BGC, w=FX, h=FY):
    pal = pal or PAL
    img = Image.new('RGBA', (w, h), bg)
    px = img.load()
    for (x, y), c in spr.px.items():
        if 0 <= x < w and 0 <= y < h:
            col = pal.get(c)
            if col is None:
                raise KeyError('팔레트에 없는 문자 %r' % c)
            if isinstance(col, str):
                hh = col.lstrip('#')
                px[x, y] = (int(hh[0:2], 16), int(hh[2:4], 16), int(hh[4:6], 16), 255)
            else:
                px[x, y] = col
    return img.resize((w * scale, h * scale), Image.NEAREST)


def save_preview(spr, name='_preview.png', scale=4, bg=BGC, pal=None, w=FX, h=FY):
    frame_img(spr, pal, scale, bg, w=w, h=h).convert('RGB').save(name)
    return name


if __name__ == '__main__':
    import king_frames as KF
    allf = KF.build_all()
    which = sys.argv[1] if len(sys.argv) > 1 else 'all'
    if which in ('all', 'big'):
        for nm, (body, crown) in allf['big'].items():
            s = body.copy(); s.px.update(crown.px)
            save_preview(s, '_preview_%s.png' % nm, 4)
    if which in ('all', 'mini'):
        for nm, s in allf['mini'].items():
            save_preview(s, '_preview_%s.png' % nm, 6, w=MX, h=MY)
    print('saved previews')
