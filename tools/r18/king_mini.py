# -*- coding: utf-8 -*-
"""라운드 18 — 3페이즈 「최후의 발악 킹 슬라임」 미니 킹 (26×22 헤롱헤롱 + 26Ø 구르는 공)."""
import math
from r18lib import Spr
import king_body as KB
import king_crown as KC

MW, MH = 44, 40          # 미니 프레임 캔버스
MAX, MAY = 22, 38        # 기준점 (x 중심 22, 바닥 행 38 → 화면 GY 208)


def mini_crown(cx, base_row, tilt=0):
    """동글동글한 작은 왕관 (15×7). tilt=-1/0/1 → 살짝 기울기."""
    s = Spr(MW, MH)
    half = 7
    # 밴드
    for x in range(cx - half, cx + half + 1):
        dy = tilt if x > cx else 0
        for k in range(3):
            ch = ('Z' if k == 0 else ('Y' if k == 1 else 'g'))
            s.set(x, base_row - 2 + k + dy, ch)
    # 봉우리 3개
    peaks = [(0, 5), (-4, 4), (4, 4)]
    for (dxp, ph) in peaks:
        for j in range(ph):
            u = j / float(ph)
            hw = max(0, int(round(2.2 * (1 - u) ** 0.8)))
            yy = base_row - 3 - j
            for x in range(cx + dxp - hw, cx + dxp + hw + 1):
                ch = 'z' if x <= cx + dxp else 'Y'
                s.set(x, yy, ch)
        # 꼭대기 구슬
        s.set(cx + dxp, base_row - 3 - ph, 'Z')
        s.set(cx + dxp, base_row - 3 - ph - 1, 'Y')
    # 보석 (가운데 루비 + 양옆)
    s.set(cx, base_row - 1, 'A'); s.set(cx, base_row, 'B')
    s.set(cx - 5, base_row - 1, 'D'); s.set(cx + 5, base_row - 1, 'X')
    # 외곽선 R
    filled = set(s.px.keys())
    add = {}
    for (x, y) in filled:
        for ddx, ddy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (x + ddx, y + ddy)
            if q not in filled:
                add[q] = 'R'
    for q in add:
        s.set(q[0], q[1], 'R')
    return s


def mini_face(s, top, W, H, expr='dizzy', frame=0):
    cx = MAX
    ey = top + int(round(H * 0.44))
    # ---- 어질어질 X 눈 (5×5) ----
    for sd in (-1, 1):
        ex = cx + sd * 6 - 1
        if expr == 'dizzy':
            for i in range(5):
                for th in range(1 if i in (0, 4) else 2):
                    s.set(ex + i, ey - 2 + i + th, 'B')
                    s.set(ex + 4 - i, ey - 2 + i + th, 'B')
            s.set(ex + 2, ey, 'W')
        elif expr == 'roll':
            pass
    # ---- 볼 홍조 ----
    for sd in (-1, 1):
        s.set(cx + sd * 10, ey + 5, '0'); s.set(cx + sd * 10, ey + 6, '0')
    # ---- 입 (작게 삐죽) ----
    my = top + int(round(H * 0.70))
    if expr == 'dizzy':
        wob = [0, 1, 0][frame % 3]
        for i, ox in enumerate((-3, -2, -1, 0, 1, 2, 3)):
            s.set(cx + ox, my + (wob if i % 2 else 0), 'N')
        s.set(cx - 4, my - 1, 'N'); s.set(cx + 4, my - 1, 'N')
    return s


def build_mini_dizzy(frame=0):
    """헤롱헤롱 미니 킹 — 몸 26×22 (히트박스 26×22 정합) + 살짝 기울인 작은 왕관."""
    W, H = 26, 22
    wob = [0, 1, 1][frame % 3]
    s, top, rows = KB.build_body(W, H, cx=MAX, ay=MAY)
    # 좌우로 살짝 흔들리는 출렁임: 상단 몇 행을 1px 밀기
    KB.add_cel_shading(s, top, W, H)
    KB.add_bottom_rim(s, top, W, H, rimT=3.0)
    # 작은 광택 2점 + 기포 1개
    for (dx, dy, ch) in [(-6, 5, 'W'), (-5, 5, 'h'), (-6, 6, 'h'), (-4, 6, 'm'), (7, 4, 'h'), (8, 4, 'm')]:
        x, y = MAX + dx, top + dy
        if s.get(x, y) not in ('.', 'O', 'K'):
            s.set(x, y, ch)
    KB.add_bubble(s, MAX + 6, top + int(H * 0.55), 2)
    mini_face(s, top, W, H, 'dizzy', frame)
    KB.add_edge_line(s, top)
    # 바닥 접지 점액
    for (r, hw, c) in [(MAY, 8, '1'), (MAY + 1, 6, '2')]:
        for x in range(MAX - hw, MAX + hw + 1):
            s.set(x, r, c)
    # 작은 왕관 (살짝 기울어짐)
    tilt = [0, 1, -1][frame % 3]
    c = mini_crown(MAX + (1 if tilt > 0 else (-1 if tilt < 0 else 0)), top + 3, tilt)
    s.px.update(c.px)
    return s


def build_mini_roll(frame=0):
    """구르는 공 — 지름 26 원 + 회전하는 금빛 왕관 띠·보석·눈."""
    s = Spr(MW, MH)
    cx = MAX
    cy = MAY - 13
    r = 13
    # ---- 몸통 원 + 명암 ----
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            d = dx * dx + dy * dy
            if d > r * r:
                continue
            u = dx / float(r)
            v = dy / float(r)
            nz = math.sqrt(max(0.0, 1 - u * u - v * v))
            lx, ly, lz = -0.52, -0.60, 0.61
            dv = u * lx + v * ly + nz * lz
            ed = math.sqrt(d)
            dv -= 0.50 * max(0.0, 1 - (r - ed) / 4.0) ** 1.2
            if dv >= 0.72: ch = 'c'
            elif dv >= 0.48: ch = 'b'
            elif dv >= 0.30: ch = 't'
            elif dv >= 0.14: ch = 'u'
            elif dv >= 0.04: ch = 'v'
            else: ch = 'w'
            s.set(cx + dx, cy + dy, ch)
    # ---- 회전하는 금빛 왕관 띠 (공을 두른 호, 4px + 어두운 테두리) ----
    ang = frame * (math.pi / 4)          # 프레임마다 45° 회전
    for a100 in range(0, 1441):
        t = (a100 / 1440.0) * math.pi * 2
        yy = math.sin(t) * r
        xx = math.cos(t) * r * math.cos(ang)
        zz = math.cos(t) * math.sin(ang)
        if zz < -0.05:
            continue
        px = int(round(cx + xx))
        py = int(round(cy + yy * 0.96))
        if s.get(px, py) in ('.', 'O'):
            continue
        for (off, ch) in ((-2, 'G'), (-1, 'Z'), (0, 'Y'), (1, 'y'), (2, 'g')):
            q = s.get(px, py + off)
            if q in ('.', 'O'):
                continue
            s.set(px, py + off, ch)
    # ---- 띠 위 보석 (같이 회전) ----
    for i, aoff in enumerate((0.9, 2.6, 4.4)):
        t = aoff + frame * 0.78
        yy = math.sin(t) * r * 0.94
        xx = math.cos(t) * r * 0.94
        if math.cos(t + math.pi / 2) * math.sin(ang + 1.2) < -0.2:
            continue
        px = int(round(cx + xx)); py = int(round(cy + yy))
        col = [('A', 'B'), ('D', 'F'), ('X', 'C')][i % 3]
        s.set(px, py, col[0]); s.set(px - 1, py, col[1]); s.set(px, py - 1, col[1])
        s.set(px + 1, py, col[0]); s.set(px, py + 1, col[0]); s.set(px - 1, py - 1, 'W')
        s.set(px + 2, py, col[0]); s.set(px, py + 2, col[0])
    # ---- 사나운 작은 눈 2개 (공 앞면, 왕관 띠가 지나가지 않는 자리) ----
    for sd in (-1, 1):
        ex = cx + sd * 5 - 1
        for dx in range(4):
            for dy in range(4):
                if (dx == 0 or dx == 3) and (dy == 0 or dy == 3):
                    continue
                if s.get(ex + dx, cy + 1 + dy) in ('.', 'O'):
                    continue
                s.set(ex + dx, cy + 1 + dy, 'N')
        s.set(ex + 1, cy + 2, 'W'); s.set(ex + 2, cy + 2, 'f'); s.set(ex + 1, cy + 3, 'f')
        # 사나운 눈썹선
        s.set(ex, cy, 'N'); s.set(ex + 1, cy, 'N'); s.set(ex + 2, cy + 1, 'N'); s.set(ex + 3, cy + 1, 'N')
    # ---- 광택 (고정: 왼쪽 위) ----
    for (dx, dy, ch) in [(-7, -6, 'W'), (-6, -6, 'h'), (-7, -5, 'h'), (-5, -6, 'm'), (-6, -5, 'm'), (-8, -4, 'm'), (-4, -7, 'm')]:
        if s.get(cx + dx, cy + dy) not in ('.', 'O'):
            s.set(cx + dx, cy + dy, ch)
    # ---- 외곽선 O ----
    filled = set(s.px.keys())
    add = {}
    for (x, y) in filled:
        for ddx, ddy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (x + ddx, y + ddy)
            if q not in filled:
                add[q] = 'O'
    for q in add:
        s.set(q[0], q[1], 'O')
    return s
