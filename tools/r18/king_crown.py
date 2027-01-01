# -*- coding: utf-8 -*-
"""라운드 18 킹 슬라임 — 보석 왕관 (입체 곡선 금관: 정면 3봉우리 + 양옆 곡선 뿔 + 금구슬 + 루비/사파이어/에메랄드 + 벨벳 안감)."""
import math
from r18lib import Spr

# 왕관 프레임 좌표 (프레임 128×136 기준)
CW = 60          # 왕관 전체 폭
BAND_H = 11      # 밴드 높이
PEAK_H = 21      # 가운데 봉우리 높이 (밴드 위)


def crown_bottom_row(x, cx, base_row, half=27, dip=5.0):
    dxn = min(1.0, abs(x - cx) / float(half))
    return base_row - int(round(dip * (dxn ** 1.7)))


def build_crown(cx=64, base_row=59, bounce=0, sparkle_mask=None):
    """왕관 Spr. base_row = 밴드 아랫면(가운데) 행. bounce = 프레임별 1px 탄력 바운스."""
    s = Spr(128, 136)
    br = base_row - bounce
    half = 27

    # ---------- 벨벳 안감 (봉우리 뒤로 보이는 진홍 아치) ----------
    for x in range(cx - half + 3, cx + half - 2):
        top_band = crown_bottom_row(x, cx, br, half) - BAND_H
        dxn = (x - cx) / float(half - 4)
        vh = int(round(9 * math.sqrt(max(0.0, 1 - dxn * dxn))))
        for k in range(1, vh + 1):
            yy = top_band - k
            ch = 'r'
            if k >= vh - 1: ch = 'E'
            elif k >= vh - 4: ch = 'e'
            # 세로 골(주름) 음영
            if (x - cx) % 5 == 2 and k < vh - 1: ch = 'r'
            s.set(x, yy, ch)

    # ---------- 봉우리 3개 ----------
    peaks = [
        # (dx, 밴드 위로 솟는 높이, 밑동 반폭, 굽힘)
        (0, 23, 9.5, 0),
        (-13, 18, 8.0, -0.5),
        (13, 18, 8.0, 0.5),
        (-23, 13, 4.8, -1.3),
        (23, 13, 4.8, 1.3),
    ]
    order = sorted(peaks, key=lambda p: -p[1])
    for (dxp, ph, bhw, bend) in peaks:
        pcx = cx + dxp
        base_top = crown_bottom_row(pcx, cx, br, half) - BAND_H + 1
        for j in range(ph):
            u = j / float(ph)                     # 0 밑동 → 1 꼭대기
            hw = max(1, int(round(bhw * (1 - u) ** 0.82)))
            off = bend * (u ** 2) * 3.0
            xc = int(round(pcx + off))
            yy = base_top - j
            for x in range(xc - hw, xc + hw + 1):
                t = (x - (xc - hw)) / max(1, 2 * hw)   # 0 왼쪽 → 1 오른쪽
                if t < 0.30: ch = 'z'
                elif t < 0.62: ch = 'Y'
                elif t < 0.86: ch = 'y'
                else: ch = 'g'
                # 왼쪽 가장자리 하이라이트
                if t < 0.14 and hw >= 2: ch = 'Z'
                s.set(x, yy, ch)
    # ---------- 밴드 ----------
    for x in range(cx - half, cx + half + 1):
        bot = crown_bottom_row(x, cx, br, half)
        top = bot - BAND_H
        for yy in range(top, bot + 1):
            k = yy - top
            if k == 0: ch = 'Z'
            elif k == 1: ch = 'z'
            elif k <= 4: ch = 'Y'
            elif k <= 7: ch = 'y'
            elif k <= 9: ch = 'g'
            else: ch = 'G'
            s.set(x, yy, ch)
    # ---------- 금구슬 팁 ----------
    tips = [(0, 0), (-13, 1), (13, 1), (-23, 3), (23, 3)]
    for (dxp, pi) in tips:
        ph, bhw, bend = peaks[pi][1], peaks[pi][2], peaks[pi][3]
        base_top = crown_bottom_row(cx + dxp, cx, br, half) - BAND_H + 1
        xc = int(round(cx + dxp + bend * 3.0))
        yy = base_top - ph
        r = 3 if pi == 0 else 2
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                if dx * dx + dy * dy <= r * r:
                    ch = 'z' if (dx + dy < 0) else ('Y' if (dx + dy < 2) else 'g')
                    s.set(xc + dx, yy + dy, ch)
        s.set(xc - 1, yy - 1, 'Z')
        if r >= 3:
            s.set(xc - 2, yy, 'Z')
    # ---------- 보석 ----------
    band_mid = lambda x: crown_bottom_row(x, cx, br, half) - BAND_H // 2
    # 가운데 루비 (마름모 9×9)
    gy = band_mid(cx)
    for dy in range(-5, 6):
        span = 4 - abs(dy) if abs(dy) <= 4 else -1
        for dx in range(-span, span + 1):
            if span < 0: continue
            ch = 'A'
            if dx + dy <= -1: ch = 'B'
            if dx + dy <= -3: ch = 'W'
            if abs(dx) + abs(dy) >= 4: ch = 'a' if dx > 0 else 'A'
            s.set(cx + dx, gy + dy, ch)
    # 양옆 사파이어 / 에메랄드 (5×5 둥근 사각)
    for (ox, main, dark, light) in [(-17, 'D', 'd', 'F'), (17, 'D', 'd', 'F'), (-24, 'X', 'x', 'C'), (24, 'X', 'x', 'C')]:
        gy2 = band_mid(cx + ox)
        for dy in range(-3, 4):
            for dx in range(-3, 4):
                if abs(dx) + abs(dy) >= 6: continue
                if abs(dx) + abs(dy) >= 5: ch = 'R'
                elif dy <= -2 or (dx <= -2 and dy <= 0): ch = light
                elif dy >= 1 or dx >= 2: ch = dark
                else: ch = main
                s.set(cx + ox + dx, gy2 + dy, ch)
        # 반짝임 점
        s.set(cx + ox - 1, gy2 - 1, 'W')
    # 리벳 (작은 금 구슬 6개)
    for ox in (-21, -11, -6, 6, 11, 21):
        yy = crown_bottom_row(cx + ox, cx, br, half) - 2
        s.set(cx + ox, yy, 'Z'); s.set(cx + ox, yy - 1, 'z')
    # ---------- 전체 외곽선 R (왕관 실루엣 바깥 1px, 4방향) + 오목 코너) ----------
    filled = set(s.px.keys())
    add = {}
    for (x, y) in filled:
        for ddx, ddy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (x + ddx, y + ddy)
            if q not in filled:
                add[q] = 'R'
    for q in add:
        s.set(q[0], q[1], 'R')
    for (x, y) in list(s.px.keys()):
        if s.get(x, y) != '.': continue
        for sx, sy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
            if s.get(x + sx, y) != '.' and s.get(x, y + sy) != '.' and s.get(x + sx, y + sy) != '.':
                s.set(x, y, 'R'); break
    return s
