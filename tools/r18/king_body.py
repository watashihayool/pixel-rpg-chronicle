# -*- coding: utf-8 -*-
"""라운드 18 킹 슬라임 — 젤리 몸통 래스터 v7 (둥근 접지 + 코어 섀도 + 투과광 림)."""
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
            d = light_val(x, r, top, W, H, cx=cx)
            s.set(x, r, 'c' if d >= 0.745 else 'b')
    # ---- 가장자리 거리 ----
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
    s._cx = cx; s._W = W; s._H = H; s._top = top
    s._mask = mask; s._dist = dist
    return s, top, rows


def add_cel_shading(s, top, W, H, rimT=5.0, coreT=6.0):
    """그림자 셀 — 빛 필드 + 가장자리 방향 가중(셀렉티브)으로 만든 부드러운 셀 밴드."""
    mask = s._mask; dist = s._dist
    cx = getattr(s, '_cx', CX)
    for (x, y), dd in dist.items():
        d = light_val(x, y, top, W, H, cx=cx)
        ux = (x - cx) / (W / 2.0)
        vv = (y - top) / max(1.0, H)
        wdir = 0.35 + 0.65 * max(0.0, min(1.0, ux * 0.55 + vv * 0.45 + 0.45))
        edge = max(0.0, 1.0 - dd / 11.0) ** 1.3 * wdir
        d2 = d - 0.46 * edge
        if d2 >= 0.745: ch = 'c'
        elif d2 >= 0.50: ch = 'b'
        elif d2 >= 0.33: ch = 't'
        elif d2 >= 0.16: ch = 'u'
        elif d2 >= 0.05: ch = 'v'
        else: ch = 'w'
        s.set(x, y, ch)
    return s


def add_bottom_rim(s, top, W, H, rimT=5.0):
    """아래 가장자리 투과광 — 바닥 윤곽을 따라 밝게 빛나는 렌즈형 젤리 림."""
    mask = s._mask
    cx = getattr(s, '_cx', CX)
    cols = {}
    for (x, y) in mask:
        if x not in cols or y > cols[x]:
            cols[x] = y
    for x, yb in cols.items():
        dxn = abs(x - cx) / (W / 2.0)
        rim = int(round(1.0 + (rimT - 1.0) * math.sqrt(max(0.0, 1 - min(1.0, dxn / 0.66) ** 2))))
        for k in range(rim):
            yy = yb - k
            if yy <= top: continue
            cur = s.get(x, yy)
            if cur in ('.', 'O', 'K', 'w'): continue
            if k == 0: s.set(x, yy, 'l')
            elif k <= 2: s.set(x, yy, 'c')
            else: s.set(x, yy, 't')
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
    # 그늘 쪽(오른쪽·아래) 안쪽 경계 K
    for (x, y), dd in s._dist.items():
        if dd != 1: continue
        if s.get(x + 1, y) == 'O' or s.get(x, y + 1) == 'O':
            s.set(x, y, 'K')
    return s


B3 = ["..hhh..", ".hWWll.", "hWllllt", "hlllltt", "hlllttt", ".hlttt.", "..ttt.."]
B2 = [".hhh.", "hWllt", "hlltt", "hlttt", ".ttt."]


def stamp(s, pattern, bx, by, skip='.OK'):
    h = len(pattern)
    for j, row in enumerate(pattern):
        for i, ch in enumerate(row):
            if ch == '.': continue
            x = bx + i - len(row) // 2
            y = by + j - h // 2
            if s.get(x, y) in skip: continue
            s.set(x, y, ch)
    return s


def add_bubble(s, bx, by, r=3):
    return stamp(s, B3 if r >= 3 else B2, bx, by)


def add_bubbles(s, top, W, H, frame=0):
    cx = getattr(s, '_cx', CX)
    pts = [
        (cx - 36, top + int(H * 0.42), 3, 0),
        (cx + 31, top + int(H * 0.34), 2, 1),
        (cx - 17, top + int(H * 0.16), 2, 2),
        (cx + 39, top + int(H * 0.58), 2, 3),
    ]
    for i, (bx, by, r, ph) in enumerate(pts):
        yy = by + [0, -2, -3, -1][(frame + ph) % 4]
        add_bubble(s, bx, yy, r)
    return s


def add_gloss(s, top, W, H):
    """좌상단 큰 초승달 광택(크림→화이트) + 흰 스펙큘러 + 작은 점 광택."""
    cx = getattr(s, '_cx', CX)
    hcx, hcy = cx - W * 0.095, top + H * 0.520
    rx, ry = W * 0.295, H * 0.335
    for ang_deg in range(198, 262, 1):
        a = math.radians(ang_deg)
        wgt = math.sin(math.pi * (ang_deg - 198) / (262 - 198)) ** 0.45
        th = 1.0 + 8.4 * wgt
        for k in range(int(round(th))):
            x = int(round(hcx + math.cos(a) * (rx - k * 0.95)))
            y = int(round(hcy + math.sin(a) * (ry - k * 0.95)))
            if s.get(x, y) in ('.', 'O', 'K'): continue
            s.set(x, y, 'h' if k <= 1 else ('m' if k <= 3 else ('l' if k <= 5 else 'c')))
    # 흰 스펙큘러 (초승달 꼭대기 안쪽)
    for (dx, dy, c) in [(-1, -1, 'W'), (0, -1, 'W'), (1, -1, 'W'), (-2, 0, 'W'), (-1, 0, 'W'), (0, 0, 'W'), (1, 0, 'W'), (0, 1, 'W'), (1, 1, 'h'), (-1, 1, 'W')]:
        x = int(cx - W * 0.205 + dx); y = int(top + H * 0.245 + dy)
        if s.get(x, y) not in ('.', 'O', 'K'):
            s.set(x, y, c)
    gx, gy = int(cx + W * 0.20), int(top + H * 0.185)
    for (dx, dy, c) in [(0, 0, 'W'), (1, 0, 'h'), (0, 1, 'h'), (1, 1, 'm'), (2, 1, 'l'), (1, 2, 'l')]:
        if s.get(gx + dx, gy + dy) not in ('.', 'O', 'K'):
            s.set(gx + dx, gy + dy, c)
    return s


def add_puddle(s, W=101, cx=CX):
    rows = [
        (128, 0.40, '1', 0.60, '2'),
        (129, 0.46, '1', 0.55, '2'),
        (130, 0.38, '1', 0.30, '3'),
        (131, 0.27, '1', 0.0, None),
        (132, 0.14, '1', 0.0, None),
    ]
    for (r, frac, c1, f2, c2) in rows:
        hw = int(round(W * 0.5 * frac))
        for x in range(cx - hw, cx + hw + 1):
            s.set(x, r, c1)
        if c2:
            hw2 = int(round(hw * f2))
            for x in range(cx - hw2, cx + hw2 + 1):
                s.set(x, r, c2)
    s.set(cx - int(W * 0.24), 128, '3')
    s.set(cx + int(W * 0.20), 129, '3')
    return s
