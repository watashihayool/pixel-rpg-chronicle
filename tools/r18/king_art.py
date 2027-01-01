# -*- coding: utf-8 -*-
"""라운드 18 킹 슬라임 — 프레임 조립 (몸통 + 얼굴 + 왕관)."""
from r18lib import Spr
import king_body as KB
import king_face as KF
import king_crown as KC

CX, AY = KB.CX, KB.AY


def add_crown_shadow(s, cx, base_row, bounce=0, half=27, dip=5.0):
    """왕관이 젤리 정수리에 눌려 박힌 자리 — 밴드 아랫면 바로 아래에 진한 그림자 곡선."""
    br = base_row - bounce
    for x in range(cx - half - 1, cx + half + 2):
        bot = KC.crown_bottom_row(x, cx, br, half, dip)
        for k in range(1, 5):
            yy = bot + k
            cur = s.get(x, yy)
            if cur in ('.', 'O', 'K'): continue
            if k <= 2: s.set(x, yy, 'u')
            elif cur in ('c', 'b'): s.set(x, yy, 't')
    return s


def build_body_sprite(W=101, H=79, expr='idle', frame=0, face=True, dy=0, puddle=True, gloss=True,
                      crown=True, crown_bounce=0, crown_base=59):
    s, top, rows = KB.build_body(W, H)
    if dy:
        s = s.shift(0, dy)
        s._mask = {(x, y + dy): v for (x, y), v in s._mask.items()}
        s._dist = {(x, y + dy): v for (x, y), v in s._dist.items()}
        top += dy
    KB.add_cel_shading(s, top, W, H)
    KB.add_bottom_rim(s, top, W, H)
    if gloss:
        KB.add_gloss(s, top, W, H)
        KB.add_bubbles(s, top, W, H, frame)
    if face:
        ey = top + int(round(H * 0.455))
        my = top + int(round(H * 0.715))
        KF.draw_face(s, CX, ey, expr, gap=21, my=my)
    KB.add_edge_line(s, top)
    if puddle:
        KB.add_puddle(s, W)
    if crown:
        cbase = crown_base + (top - (AY - H))
        add_crown_shadow(s, CX, cbase, crown_bounce)
        c = KC.build_crown(CX, cbase, crown_bounce)
        s.px.update(c.px)
    return s, top
