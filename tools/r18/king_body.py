# -*- coding: utf-8 -*-
"""라운드 20 킹 슬라임 — 몸통 래스터: 4톤 클래식 셀 셰이딩 흑색 젤리.

라운드 18b 의 6~7단 구면 그라데이션·초승달 글로스·기포·투과광 림·코어를 덜어내고,
면(silhouette)은 그대로 두되 색 면을 깔끔한 3~4톤 셀로만 나눈다:
  L 상단 밝은 면 → B 기본 → D 어두운 아랫면 → O 1px 외곽선, 좌상단에 작은 콩 모양 광택 1~2개.
"""
import math
from r18lib import Spr

FW, FH = 128, 136
CX, AY = 64, 128


def body_half(t, half_max, p=2.0, cut=0.17, taper=0.10, taper_from=0.72):
    y = -1.0 + (1.0 + (1.0 - 2 * cut)) * t
    y = max(-1.0, min(0.999, y))
    f = (1.0 - abs(y) ** p) ** (1.0 / p)
    if t > taper_from:
        q = (t - taper_from) / (1 - taper_from)
        f *= 1.0 - taper * (q ** 1.8)
    return max(1, round(half_max * f))


def light_val(x, y, top, W, H, cx=CX):
    rx = W / 2.0
    ry = H * 0.66
    cy = top + H * 0.60
    u = (x - cx) / rx
    v = (y - cy) / ry
    nz = math.sqrt(max(0.0, 1 - min(1.0, u * u + v * v)))
    lx, ly, lz = -0.52, -0.60, 0.608
    return u * lx + v * ly + nz * lz


def bottom_curve(x, half_max, dip=15, pw=1.9, cx=CX, ay=AY):
    dxn = min(1.0, abs(x - cx) / max(1.0, half_max))
    return (ay - 1) - int(round(dip * (dxn ** pw)))


LIT_T = 0.86       # 이 위는 상단 밝은 면 'L' (왼쪽 위 초승달 면 ~20%)
DARK_T = 0.12      # 이 아래는 어두운 아랫면 'D' (오른쪽 아래·바닥 ~16%)


def build_body(W=101, H=79, cx=CX, ay=AY, dip=None):
    s = Spr(FW, FH)
    top = ay - H
    if dip is None:
        dip = max(2, int(round(H * 0.19)))
    half_max = W / 2.0
    rows = {}
    for r in range(top, ay):
        t = (r - top) / max(1, H - 1)
        rows[r] = body_half(t, half_max)
    mask = {}
    for r in range(top, ay):
        hw = rows[r]
        for x in range(cx - hw, cx + hw + 1):
            if r > bottom_curve(x, half_max, cx=cx, dip=dip, ay=ay):
                continue
            mask[(x, r)] = True
            s.set(x, r, 'B')
    # ---- 가장자리 거리 (아래 접지 그늘용) ----
    INF = 99
    dist = {}
    queue = []
    for (x, y) in mask:
        if (x - 1, y) not in mask or (x + 1, y) not in mask or (x, y - 1) not in mask or (x, y + 1) not in mask:
            dist[(x, y)] = 1; queue.append((x, y))
        else:
            dist[(x, y)] = INF
    qi = 0
    while qi < len(queue):
        (x, y) = queue[qi]; qi += 1
        dd = dist[(x, y)] + 1
        for (nx, ny) in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if (nx, ny) in mask and dist[(nx, ny)] > dd:
                dist[(nx, ny)] = dd; queue.append((nx, ny))
    # ---- 바닥 열 (아래 접지 그늘 밴드) ----
    col_bot = {}
    for (x, y) in mask:
        if x not in col_bot or y > col_bot[x]:
            col_bot[x] = y
    s._cx = cx; s._W = W; s._H = H; s._top = top
    s._mask = mask; s._dist = dist; s._colbot = col_bot
    return s, top, rows


def add_cel_shading(s, top, W, H, litT=LIT_T, darkT=DARK_T):
    """깔끔한 3톤 셀 — 상단 밝은 면 'L' · 기본 'B' · 어두운 아랫면 'D' (넓고 단순한 두 면)."""
    mask = s._mask; col_bot = s._colbot
    cx = getattr(s, '_cx', CX)
    for (x, y) in mask:
        d = light_val(x, y, top, W, H, cx=cx)
        if d >= litT:
            ch = 'L'
        elif d <= darkT or y >= col_bot[x] - 1:
            ch = 'D'
        else:
            ch = 'B'
        s.set(x, y, ch)
    return s


def add_bottom_rim(s, top, W, H, rimT=0):
    """라운드 20: 투과광 림 없음(심플). 호환용 빈 함수."""
    return s


def add_edge_line(s, top):
    filled = set(s._mask.keys())
    add = {}
    for (x, y) in filled:
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (x + dx, y + dy)
            if q not in filled:
                add[q] = 'O'
    for q in add:
        s.set(q[0], q[1], 'O')
    for (x, y) in list(s.px.keys()):
        if s.get(x, y) != '.': continue
        for sx, sy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
            if s.get(x + sx, y) != '.' and s.get(x, y + sy) != '.' and s.get(x + sx, y + sy) != '.':
                s.set(x, y, 'O'); break
    return s


# 작은 콩 모양 광택 (7×5) — h 테두리 + W 속
GLOSS_BEAN = [
    "..hhhh...",
    ".hWWWWh..",
    "hWWWWWWh.",
    ".hWWWWWh.",
    "..hhh.Wh.",
    "......h..",
]
# 작은 곁점 광택 (3×3)
GLOSS_DOT = [
    ".h.",
    "hWh",
    ".h.",
]


def stamp(s, pattern, bx, by, skip='.O'):
    h = len(pattern)
    for j, row in enumerate(pattern):
        for i, ch in enumerate(row):
            if ch == '.': continue
            x = bx + i - len(row) // 2
            y = by + j - h // 2
            if s.get(x, y) in skip: continue
            s.set(x, y, ch)
    return s


def add_gloss(s, top, W, H):
    """좌상단에 작고 쫀득한 콩 모양 광택 1개 + 작은 곁점 1개 (사람이 찍은 듯 단순하게)."""
    cx = getattr(s, '_cx', CX)
    bx = int(round(cx - W * 0.190))
    by = int(round(top + H * 0.225))
    stamp(s, GLOSS_BEAN, bx, by)
    # 작은 곁점 — 콩 광택 오른쪽 아래에 살짝 떨어뜨린 1점
    stamp(s, GLOSS_DOT, bx + int(round(W * 0.105)), by + int(round(H * 0.115)))
    return s


def add_puddle(s, W=101, cx=CX):
    """바닥 접지 — 단순한 두 톤 타원 그림자 (기존 좌표 그대로 → bbox 유지)."""
    rows = [
        (128, 0.42, 'D', 0.30, 'L'),
        (129, 0.47, 'D', 0.26, 'B'),
        (130, 0.38, 'D', 0.0, None),
        (131, 0.25, 'D', 0.0, None),
        (132, 0.12, 'D', 0.0, None),
    ]
    for (r, frac, c1, f2, c2) in rows:
        hw = int(round(W * 0.5 * frac))
        for x in range(cx - hw, cx + hw + 1):
            s.set(x, r, c1)
        if c2:
            hw2 = int(round(hw * f2))
            for x in range(cx - hw2, cx + hw2 + 1):
                s.set(x, r, c2)
    return s
