# -*- coding: utf-8 -*-
"""라운드 20 — 3페이즈 「최후의 발악 킹 슬라임」 미니 킹 (26×22 헤롱헤롱 + 26Ø 구르는 공).

같은 4톤 심플 블랙 젤리 + 작은 3봉우리 금왕관 + 단순한 `x`(dizzy) / `o`(roll) 눈만 남긴다.
"""
import math
from r18lib import Spr
import king_body as KB
import king_crown as KC

MW, MH = 44, 40          # 미니 프레임 캔버스
MAX, MAY = 22, 38        # 기준점 (x 중심 22, 바닥 행 38 → 화면 GY 208)


def mini_crown(cx, base_row, tilt=0):
    """작은 3봉우리 클래식 금왕관 — 밴드 3행 + 봉우리 3개(가운데 4행) + 가운데 루비 1점."""
    s = Spr(MW, MH)
    half = 6

    def put(x, y, ch):
        s.set(x, y, ch)

    # 봉우리 (뒤 → 앞): 양옆 2개 먼저
    def peak(pcx, rows):
        for j, hw in enumerate(rows):           # j=0 밑동 행
            yy = base_row - 3 - j + (tilt if pcx > cx and tilt > 0 else 0)
            for x in range(pcx - hw, pcx + hw + 1):
                if hw == 0:
                    ch = 'Y'
                else:
                    t = (x - (pcx - hw)) / float(2 * hw)
                    ch = 'Z' if t < 0.34 else ('Y' if t < 0.70 else 'y')
                put(x, yy, ch)

    peak(cx - 4, [1, 1, 0])
    peak(cx + 4, [1, 1, 0])
    peak(cx, [2, 1, 1, 0])
    # 밴드 3행 (왼쪽 절반에 하이라이트)
    for x in range(cx - half, cx + half + 1):
        dy = tilt if (x > cx and tilt > 0) else 0
        put(x, base_row - 2 + dy, 'Z')
        put(x, base_row - 1 + dy, 'Z' if x < cx - 3 else ('Y' if x <= cx + 3 else 'y'))
        put(x, base_row + dy, 'y')
    # 가운데 루비 (1~2px)
    put(cx, base_row - 1, 'r')
    put(cx, base_row, 'p')
    # 외곽선 G (4방향 + 오목 코너)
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


X_EYE = ["f...f", ".f.f.", "..f..", ".f.f.", "f...f"]


def mini_face(s, top, W, H, expr='dizzy', frame=0):
    cx = MAX
    ey = top + int(round(H * 0.47))
    if expr == 'dizzy':
        # 어질어질 `x` 눈 2개 (연노랑 5×5)
        for sd in (-1, 1):
            ex = cx + sd * 6
            for j, row in enumerate(X_EYE):
                for i, ch in enumerate(row):
                    if ch == 'f':
                        s.set(ex - 2 + i, ey - 2 + j, 'f')
        # 작은 물결 입
        my = top + int(round(H * 0.72))
        wob = [0, 1, 0][frame % 3]
        for i, ox in enumerate((-2, -1, 0, 1, 2)):
            s.set(cx + ox, my + ((wob if i % 2 else 0)), 'f')
    return s


def build_mini_dizzy(frame=0):
    """헤롱헤롱 미니 킹 — 몸 26×22 (히트박스 26×22 정합) + 살짝 기울인 작은 왕관."""
    W, H = 26, 22
    s, top, rows = KB.build_body(W, H, cx=MAX, ay=MAY)
    KB.add_cel_shading(s, top, W, H)
    # 작은 광택 1점
    for dx, dy, ch in [(-6, 5, 'h'), (-5, 5, 'W'), (-4, 5, 'W'), (-5, 6, 'h'), (-4, 6, 'h')]:
        x, y = MAX + dx, top + dy
        if s.get(x, y) in ('L', 'B'):
            s.set(x, y, ch)
    mini_face(s, top, W, H, 'dizzy', frame)
    KB.add_edge_line(s, top)
    # 바닥 접지 — 단순한 어두운 그림자
    for (r, hw, c) in [(MAY, 8, 'D'), (MAY + 1, 5, 'D')]:
        for x in range(MAX - hw, MAX + hw + 1):
            s.set(x, r, c)
    # 작은 왕관 — 살짝 흔들리며 앉는다
    tilt = [0, 1, -1][frame % 3]
    c = mini_crown(MAX + (1 if tilt > 0 else (-1 if tilt < 0 else 0)), top + 3 + (1 if tilt < 0 else 0), tilt)
    s.px.update(c.px)
    return s


def build_mini_roll(frame=0):
    """구르는 공 — 26Ø 심플 블랙 젤리 공 + 꼭대기의 작은 금왕관 + 구르며 도는 동그란 `o` 눈."""
    s = Spr(MW, MH)
    cx = MAX
    cy = MAY - 13
    r = 13
    # ---- 몸통 원: 3톤 셀 셰이딩 ----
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
            if dv >= KB.LIT_T:
                ch = 'L'
            elif dv <= KB.DARK_T or dy >= r - 2:
                ch = 'D'
            else:
                ch = 'B'
            s.set(cx + dx, cy + dy, ch)
    # ---- 광택 (왼쪽 위 작은 콩) ----
    for dx, dy, ch in [(-6, -7, 'h'), (-5, -7, 'h'), (-4, -7, 'h'),
                       (-7, -6, 'h'), (-6, -6, 'W'), (-5, -6, 'W'), (-4, -6, 'W'), (-3, -6, 'h'),
                       (-7, -5, 'h'), (-6, -5, 'W'), (-5, -5, 'W'), (-4, -5, 'W'), (-3, -5, 'h'),
                       (-6, -4, 'h'), (-5, -4, 'h'), (-4, -4, 'h')]:
        if s.get(cx + dx, cy + dy) in ('L', 'B'):
            s.set(cx + dx, cy + dy, ch)
    for dx, dy, ch in [(-3, -2, 'h'), (-2, -2, 'W'), (-2, -1, 'h')]:
        if s.get(cx + dx, cy + dy) in ('L', 'B'):
            s.set(cx + dx, cy + dy, ch)
    # ---- 구르며 도는 `o` 눈 2개 ----
    ang = frame * (math.pi / 2) + 0.55
    for sd in (-1, 1):
        a = ang + sd * 0.42
        ex = int(round(cx + math.cos(a) * 7.4))
        ey = int(round(cy + math.sin(a) * 7.4))
        for (dx, dy, ch) in [(0, -1, 'f'),
                             (-1, 0, 'f'), (0, 0, 'P'), (1, 0, 'f'),
                             (0, 1, 'f')]:
            if s.get(ex + dx, ey + dy) in ('L', 'B', 'D'):
                s.set(ex + dx, ey + dy, ch)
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
    # ---- 꼭대기의 작은 금왕관 (공과 함께 살짝 흔들린다) ----
    bob = [0, 1, 0, 1][frame % 4]
    tilt = [0, 1, 0, -1][frame % 4]
    c = mini_crown(cx + (tilt if tilt else 0), cy - r + 2 + bob, tilt)
    s.px.update(c.px)
    return s
