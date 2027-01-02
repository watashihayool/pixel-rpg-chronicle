# -*- coding: utf-8 -*-
"""라운드 20 킹 슬라임 — 프레임 조립 (몸통 → 셀 셰이딩 → 광택 → 얼굴 → 외곽선 → 접지 → 왕관)."""
from r18lib import Spr
import king_body as KB
import king_face as KF
import king_crown as KC

CX, AY = KB.CX, KB.AY


def add_crown_shadow(s, cx, base_row, bounce=0, half=None, dip=None):
    """왕관이 젤리 정수리에 얹힌 자리 — 밴드 바로 아래 2행을 어두운 'D' 로 눌러 준다."""
    half = KC.HW - 2 if half is None else half
    br = base_row - bounce
    for x in range(cx - half, cx + half + 1):
        bot = KC.crown_bottom_row(x, cx, br)
        for k in (1, 2):
            yy = bot + k
            if s.get(x, yy) in ('.', 'O'):
                continue
            s.set(x, yy, 'D')
    return s


def build_body_sprite(W=101, H=79, expr='idle', frame=0, face=True, dy=0, puddle=True, gloss=True,
                      crown=True, crown_bounce=0, crown_base=55):
    s, top, rows = KB.build_body(W, H)
    if dy:
        s = s.shift(0, dy)
        s._mask = {(x, y + dy): v for (x, y), v in s._mask.items()}
        s._dist = {(x, y + dy): v for (x, y), v in s._dist.items()}
        s._colbot = {(x, y + dy): v for x, y in s._colbot.items()}
        top += dy
    KB.add_cel_shading(s, top, W, H)
    if gloss:
        KB.add_gloss(s, top, W, H)
    if face:
        ey = top + int(round(H * 0.455))
        my = top + int(round(H * 0.715))
        KF.draw_face(s, CX, ey, expr, gap=22, my=my)
    KB.add_edge_line(s, top)
    if puddle:
        KB.add_puddle(s, W)
    if crown:
        cbase = crown_base + (top - (AY - H))
        add_crown_shadow(s, CX, cbase, crown_bounce)
        c = KC.build_crown(CX, cbase, crown_bounce)
        s.px.update(c.px)
    return s, top
