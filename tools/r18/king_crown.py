# -*- coding: utf-8 -*-
"""라운드 20 킹 슬라임 왕관 — 깔끔한 3봉우리 클래식 골드 왕관 + 가운데 작은 루비 1개.

라운드 18 의 벨벳 아치·금구슬 5개·리벳 6개·보석 3종(루비/사파이어/에메랄드)·5봉우리를 모두 덜어내고,
밴드 1줄 + 봉우리 3개(가운데가 가장 높다) + 골드 3톤 + 진홍 루비 1개만 남긴다.
좌표 규격: base_row(밴드 아랫면 중심) 위로 정확히 31px (top = base_row - 31) — 프레임 bbox 유지용.
"""
import math
from r18lib import Spr

HW = 23           # 왕관 반폭 (밴드)
BH = 6            # 밴드 높이 (행)
DIP = 2.2         # 밴드 아랫면이 돔을 따라 살짝 휘는 정도 (px)
TOP_H = 30        # base_row 에서 왕관 꼭대기까지 높이 (고정 — 프레임 bbox 유지)
SIDE_DX, SIDE_H = 15, 22   # 옆 봉우리 중심 dx · 꼭대기 높이
# 루비 반짝임 좌표 (런타임 gl 메타용) — [dx, dy(밴드 아랫면 기준)]
GL_TIPS = [(0, -25), (-SIDE_DX, -18), (SIDE_DX, -18)]


def crown_bottom_row(x, cx, base_row, half=None, dip=None):
    half = HW if half is None else half
    dip = DIP if dip is None else dip
    dxn = min(1.0, abs(x - cx) / float(max(1, half)))
    return base_row - int(round(dip * (dxn ** 2)))


def _peak(s, pcx, apex_y, band_top, half_base, cx):
    h = band_top - apex_y               # 봉우리 높이 (행)
    if h <= 0:
        return
    for j in range(h + 1):
        u = j / float(max(1, h))        # 0 밑동 → 1 꼭대기
        hw = max(1, int(round(half_base * (1 - u) ** 0.88)))
        yy = band_top - j
        for x in range(pcx - hw, pcx + hw + 1):
            t = (x - (pcx - hw)) / float(max(1, 2 * hw))
            if t < 0.34:
                ch = 'Z'
            elif t < 0.70:
                ch = 'Y'
            else:
                ch = 'y'
            s.set(x, yy, ch)


def build_crown(cx=64, base_row=59, bounce=0, sparkle_mask=None):
    s = Spr(128, 136)
    br = base_row - bounce

    # ---------- 옆 봉우리 2개 (뒤쪽 → 왼쪽 먼저) ----------
    for sd in (-1, 1):
        pcx = cx + sd * SIDE_DX
        bt = crown_bottom_row(pcx, cx, br) - (BH - 1)
        _peak(s, pcx, br - SIDE_H, bt - 1, 6.4, cx)
    # ---------- 가운데 봉우리 ----------
    bt = br - (BH - 1)
    _peak(s, cx, br - TOP_H, bt - 1, 8.4, cx)

    # ---------- 밴드 (골드 3톤 가로 띠) ----------
    for x in range(cx - HW, cx + HW + 1):
        bot = crown_bottom_row(x, cx, br)
        top = bot - (BH - 1)
        for yy in range(top, bot + 1):
            k = yy - top
            if k == 0:
                ch = 'Z'
            elif k <= 2:
                ch = 'Y'
            elif k <= 4:
                ch = 'y'
            else:
                ch = 'y'
            # 왼쪽 1/3 은 한 톤 더 밝게 (빛이 왼쪽 위에서 온다)
            if x < cx - HW * 0.35 and k == 1:
                ch = 'Z'
            s.set(x, yy, ch)

    # ---------- 가운데 루비 1개 (5×5 마름모) ----------
    gy = br - 3
    ruby = [
        (-1, -2, 'R'), (0, -2, 'r'), (1, -2, 'R'),
        (-2, -1, 'R'), (-1, -1, 'p'), (0, -1, 'p'), (1, -1, 'r'), (2, -1, 'R'),
        (-2, 0, 'R'), (-1, 0, 'r'), (0, 0, 'p'), (1, 0, 'r'), (2, 0, 'r'), (3, 0, 'R'),
        (-2, 1, 'R'), (-1, 1, 'r'), (0, 1, 'r'), (1, 1, 'r'), (2, 1, 'R'),
        (-1, 2, 'R'), (0, 2, 'R'), (1, 2, 'R'),
    ]
    for dx, dy, ch in ruby:
        s.set(cx + dx, gy + dy, ch)

    # ---------- 전체 외곽선 G (4방향 + 오목 코너) ----------
    filled = set(s.px.keys())
    add = {}
    for (x, y) in filled:
        for ddx, ddy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (x + ddx, y + ddy)
            if q not in filled:
                add[q] = 'G'
    for q in add:
        s.set(q[0], q[1], 'G')
    for (x, y) in list(s.px.keys()):
        if s.get(x, y) != '.': continue
        for sx, sy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
            if s.get(x + sx, y) != '.' and s.get(x, y + sy) != '.' and s.get(x + sx, y + sy) != '.':
                s.set(x, y, 'G'); break
    return s
