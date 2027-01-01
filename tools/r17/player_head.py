# -*- coding: utf-8 -*-
"""플레이어 머리(표정 패치 포함) — 둥근 돔(광택 아크) + 뒤머리 + 앞머리 컬 + 얼굴 특징."""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from r17lib import Spr
from player_pal import PAL

FACE = """
............soooooooo
..........oosLLLLLLSSso
.........oLLLLLLLLLLSSso
........oLLLLLLLLLLLLSSso
.......oLLLLLLLLLLLLLLSSso
.......oLLLLLLLLLLLLLLLSSso
.......oLLLLLLLLLLLLLLLSSso
.......oLLLLLLLLLLLLLLLSSso
.......oLLLLLLLLLLLLLLLSSso
.......oLLLLLLLLLLLLLLLSSso
.......oLLLLLLLLLLLLLLLSSso
........oLLLLLLLLLLLLLLSSso
........oLLLLLLLLLLLLLSSso
.........oLLLLLLLLLLLSSso
..........oLLLLLLLLLSo
............ooSSSSSoo
"""

HAIR_TAIL = """
.OdHHHHHH
.OdHHHHHHH
.OdHHHHHHH
.OdHHHHHHHH
.OdHHHHHHHH
.OdHHHHHHHH
..OdHHHHHHH
..OdHHHHHH
..OdHHHHHH
...OdHHHHH
...OdHHHH
....OdHHH
.....OdH
......O
"""

BANGS_TOP = 8
BANGS_DEPTH = {
    4: 17, 5: 17, 6: 16, 7: 15, 8: 14, 9: 13, 10: 13, 11: 12, 12: 11, 13: 12, 14: 14, 15: 15, 16: 15,
    17: 14, 18: 13, 19: 12, 20: 12, 21: 13, 22: 15, 23: 15, 24: 14, 25: 13, 26: 12, 27: 13,
}

EYE_NEAR = """
.EEE.
EWWEE
EWWEE
EEEEE
EEIEE
.EiE.
"""
EYE_FAR = """
.EEE
EWWE
EWWE
EEEE
EEIE
.EiE
"""
# 감은 눈 (깜빡임) — 가늘게 내려온 눈꺼풀
EYE_NEAR_BLINK = """
.....
.....
EEEEE
E...E
.....
.....
"""
EYE_FAR_BLINK = """
....
....
EEEE
E..E
....
....
"""
# 피격 >< 눈
EYE_NEAR_HURT = """
E...
.E..
..E.
.E..
E...
.....
"""
EYE_FAR_HURT = """
...E
..E.
.E..
..E.
...E
.....
"""
# 힘준 눈 (공격) — 위 눈꺼풀이 내려온 날카로운 눈
EYE_NEAR_FOCUS = """
.EEE.
EEEEE
EWWEE
EEEEE
EEIEE
.EiE.
"""
EYE_FAR_FOCUS = """
.EEE
EEEE
EWWE
EEEE
EEIE
.EiE
"""


def dome(cx=15.4, cy=12.0, rx=13.8, ry=11.6, y_max=9):
    s = Spr()
    for y in range(0, y_max + 1):
        for x in range(0, 33):
            dx = (x - cx) / rx
            dy = (y - cy) / ry
            r = math.hypot(dx, dy)
            if r > 1.0:
                continue
            ang = math.degrees(math.atan2(dy, dx))
            c = 'H'
            if r > 0.88:
                c = 'O'
            elif 0.58 <= r <= 0.80 and ang < -12:
                if 0.635 <= r <= 0.71 and -126 < ang < -52:
                    c = 'G'
                elif 0.612 <= r <= 0.742 and -142 < ang < -38:
                    c = 'J'
                else:
                    c = 'h'
            s.set(x, y, c)
    return s


def build(expr='normal'):
    s = dome()
    s.paste(Spr.from_ascii(HAIR_TAIL), 1, 12)
    fc = Spr.from_ascii(FACE, 0, 10)
    s.paste(fc)
    bd = BANGS_DEPTH
    for x, dep in bd.items():
        for y in range(BANGS_TOP, dep + 1):
            if y == dep:
                s.set(x, y, 'O')
            elif y == dep - 1:
                s.set(x, y, 'd')
            else:
                s.set(x, y, 'H')
    for x in range(5, 29):
        if x in bd and (x - 1) in bd and bd[x] > bd[x - 1] and bd[x] - 2 > BANGS_TOP:
            s.set(x, bd[x] - 2, 'h')

    near, far = EYE_NEAR, EYE_FAR
    brows = True
    brow_y = 14
    if expr == 'blink':
        near, far = EYE_NEAR_BLINK, EYE_FAR_BLINK
    elif expr == 'hurt':
        near, far = EYE_NEAR_HURT, EYE_FAR_HURT
        brows = False
    elif expr == 'focus':
        near, far = EYE_NEAR_FOCUS, EYE_FAR_FOCUS
    elif expr == 'shout':
        near, far = EYE_NEAR_FOCUS, EYE_FAR_FOCUS
    # 감은/찡그린 눈은 눈 영역을 먼저 비운다 (기존 눈 픽셀 제거)
    if expr in ('blink', 'hurt'):
        s.clear_rect(9, 15, 6, 6)
        s.clear_rect(19, 15, 5, 6)
    s.paste(Spr.from_ascii(near), 10, 15)
    s.paste(Spr.from_ascii(far), 19, 15)
    if brows:
        for x in range(9, 14):
            if s.get(x, brow_y) in 'SLLs': s.set(x, brow_y, 'r')
        for x in range(19, 23):
            if s.get(x, brow_y) in 'SLLs': s.set(x, brow_y, 'r')
    # 코 (1px)
    s.set(19, 20, 't')
    # 입
    if expr == 'shout':
        for x in range(16, 21):
            if s.get(x, 21) in 'SLs': s.set(x, 21, 'M')
        for x in range(16, 21):
            if s.get(x, 22) in 'SLs': s.set(x, 22, 'm' if x in (17, 18, 19) else 'M')
        for x in range(17, 20):
            if s.get(x, 23) in 'SLs': s.set(x, 23, 'M')
    elif expr == 'hurt':
        s.set(17, 22, 'M'); s.set(18, 21, 'M'); s.set(19, 22, 'M')
    elif expr == 'focus':
        s.set(17, 22, 'M'); s.set(18, 22, 'M')
    else:
        s.set(17, 22, 'M'); s.set(18, 22, 'm'); s.set(19, 22, 'M')
    # 홍조
    for x in (8, 9, 10):
        if s.get(x, 21) in 'SLs': s.set(x, 21, 'B')
    for x in (23, 24, 25):
        if s.get(x, 21) in 'SLs': s.set(x, 21, 'B')
    return s


if __name__ == '__main__':
    s = build()
    img = s.to_image(PAL, 10, grid=False)
    img.convert('RGB').save(os.path.join(os.path.dirname(__file__), '_head_v6.png'))
