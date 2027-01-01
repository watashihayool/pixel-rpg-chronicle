# -*- coding: utf-8 -*-
"""라운드 18 킹 슬라임 얼굴 — 크고 선명한 보스 눈(흰 하이라이트+골드 링 눈동자+각진 눈썹)과 표정 세트."""
import math


def _set(s, x, y, ch, ok='.OK'):
    if s.get(x, y) in ok:
        return
    s.set(x, y, ch)


def draw_brow(s, cx, ey, side, expr='idle'):
    """굵은 각진 눈썹. side=-1(왼쪽 눈) / +1(오른쪽 눈)."""
    if expr == 'hurt':
        return s
    slant = {'idle': 6, 'focus': 8, 'roar': 8, 'jump': 6, 'slam': 5}.get(expr, 6)
    thick = {'idle': 5, 'focus': 5, 'roar': 5, 'jump': 4, 'slam': 4}.get(expr, 5)
    bx = cx + side * 21
    top_out = ey - 15          # 바깥쪽(귀 쪽)이 가장 높다
    length = 21
    for i in range(length):
        if side < 0:
            x = bx - 10 + i
        else:
            x = bx + 10 - i
        y0 = top_out + int(round((i / (length - 1)) ** 1.1 * slant))
        for t in range(thick):
            _set(s, x, y0 + t, 'N' if t > 0 else 'J')
    return s


def draw_eye_hurt(s, cx, ey, side):
    """>< 찡그린 눈 — 굵은 셰브런 2줄."""
    for i in range(10):
        for th in range(3):
            if side < 0:      # 왼쪽 눈: >
                x1 = cx - 5 + i
                x2 = cx + 4 - i
            else:             # 오른쪽 눈: <
                x1 = cx + 5 - i
                x2 = cx - 4 + i
            yy = ey - 5 + i - 1 + th
            s.set(x1, yy, 'N' if th < 2 else 'J')
            s.set(x2, yy, 'N' if th < 2 else 'J')
    return s


def draw_eye_full(s, cx, ey, side, expr='idle'):
    """흰자 → 눈동자(골드 링·진한 남색·흰 하이라이트) → 눈꺼풀 선."""
    if expr == 'hurt':
        return draw_eye_hurt(s, cx, ey, side)
    rx, ry = 9.0, 8.6
    lid = {'idle': 4.6, 'focus': 6.4, 'roar': 6.8, 'jump': 4.2, 'slam': 5.4}.get(expr, 4.6)
    eye = {}
    for dy in range(-10, 11):
        for dx in range(-10, 11):
            u = dx / rx
            v = dy / ry
            if u * u + v * v > 1.0:
                continue
            inner = (-dx * side) / rx
            topcut = -ry + 1.6 + lid * (inner * 0.5 + 0.5)
            if dy < topcut:
                continue
            eye[(cx + dx, ey + dy)] = True
    for (x, y) in eye:
        s.set(x, y, 'f')
    for (x, y) in eye:
        if (x + 1, y) not in eye or (x, y + 1) not in eye:
            s.set(x, y, 'F')
    for (x, y) in list(eye.keys()):
        for (ax, ay) in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (x + ax, y + ay)
            if q not in eye and s.get(q[0], q[1]) not in ('.', 'N'):
                s.set(q[0], q[1], 'N')
    # ---- 눈동자 (살짝 안쪽 아래로) ----
    icx = cx + int(round(side * 0.4))
    icy = ey + 2
    ir = 7.0
    iris = {}
    for dy in range(-7, 8):
        for dx in range(-7, 8):
            d = dx * dx + dy * dy
            if d <= ir * ir and (icx + dx, icy + dy) in eye:
                iris[(icx + dx, icy + dy)] = d
    blaze = expr in ('roar', 'jump')
    ring0 = '6' if blaze else '5'
    ring1 = '6' if blaze else '6'
    body0 = '5' if blaze else 'I'
    for (x, y), d in iris.items():
        if d >= (ir - 1.25) ** 2:
            s.set(x, y, ring0)
        elif d >= (ir - 2.1) ** 2:
            s.set(x, y, ring1 if (y < icy) else ring0)
        elif d <= (3.6 if blaze else 4.9):
            s.set(x, y, '4')
        else:
            s.set(x, y, body0)
    for (x, y) in iris:
        if not blaze and y < icy - 1 and s.get(x, y) == '5':
            s.set(x, y, 'I' if x > icx else '5')
        if not blaze and y >= icy + 2 and s.get(x, y) == 'I':
            s.set(x, y, '7')
    # ---- 흰 하이라이트 2개 ----
    hx, hy = icx - 2, icy - 3
    for (dx, dy) in [(0, 0), (1, 0), (0, 1), (1, 1), (2, 0), (-1, 1), (1, 2)]:
        if s.get(hx + dx, hy + dy) not in ('.', 'N'):
            s.set(hx + dx, hy + dy, 'W')
    for (dx, dy) in [(0, 0), (1, 0), (0, 1)]:
        if s.get(icx + 3 + dx, icy + 2 + dy) not in ('.', 'N'):
            s.set(icx + 3 + dx, icy + 2 + dy, 'f')
    return s


def draw_mouth(s, cx, my, expr='idle', sc=1.0):
    """입. my = 입 중심 y."""
    if expr == 'idle':
        # 도도하고 자신만만한 보스 미소 — 왼쪽은 낮고 오른쪽 입꼬리가 올라간 비뚠 미소 + 송곳니
        w = 22
        for i in range(w):
            t = i / (w - 1)
            x = cx - w // 2 + i
            yy = my + int(round(2.6 * math.sin(math.pi * t) - 2.4 * (t ** 2)))
            s.set(x, yy, 'N')
            if 0.10 < t < 0.88:
                s.set(x, yy + 1, 'N')
            if 0.30 < t < 0.70:
                s.set(x, yy + 2, 'M')
        s.set(cx - w // 2 - 1, my - 1, 'N'); s.set(cx - w // 2 - 2, my - 2, 'N'); s.set(cx - w // 2 - 2, my - 3, 'N')
        s.set(cx + w // 2, my - 3, 'N'); s.set(cx + w // 2 + 1, my - 4, 'N'); s.set(cx + w // 2 + 1, my - 5, 'N')
        # 송곳니 (왼쪽 위로 살짝 튀어나옴)
        s.set(cx - 6, my + 1, 'T'); s.set(cx - 5, my + 1, 'T'); s.set(cx - 5, my + 2, 'T'); s.set(cx - 4, my + 1, 'S')
        # 오른쪽 작은 이
        s.set(cx + 6, my + 1, 'T')
        return s
    if expr in ('roar', 'jump'):
        W = 46 if expr == 'roar' else 28
        Hh = 16 if expr == 'roar' else 9
        for j in range(Hh):
            q = j / max(1, Hh - 1)
            halfw = int(round(W / 2 * math.sqrt(max(0.0, 1 - (q * 0.97) ** 2))))
            for x in range(cx - halfw, cx + halfw + 1):
                xx = (x - cx) / max(1.0, W / 2)
                yy = my + j - int(round(2.0 * (1 - xx * xx)))     # 위 입술 가운데가 살짝 올라간 아치
                if j == 0:
                    s.set(x, yy, 'N')
                elif j <= 2:
                    s.set(x, yy, '9')
                elif j <= Hh * 0.45:
                    s.set(x, yy, 'M' if abs(xx) < 0.78 else '9')
                else:
                    s.set(x, yy, 'M')
        # 아가리 테두리 (양옆·아래 2px N)
        for j in range(Hh):
            q = j / max(1, Hh - 1)
            halfw = int(round(W / 2 * math.sqrt(max(0.0, 1 - (q * 0.97) ** 2))))
            for k in (1, 2):
                for sd in (-1, 1):
                    xx = cx + sd * (halfw + k)
                    s.set(xx, my + j - int(round(2.0 * (1 - (halfw / (W / 2)) ** 2))), 'N')
        # 아래 입술 N
        hlast = int(round(W / 2 * math.sqrt(max(0.0, 1 - (0.97) ** 2))))
        for x in range(cx - W // 4 - 2, cx + W // 4 + 3):
            s.set(x, my + Hh - 1, 'N')
            s.set(x, my + Hh, 'N')
        # 혀 (아래 가운데)
        tx0, tx1 = int(W * 0.22), int(W * 0.20)
        ty = my + Hh - (5 if expr == 'roar' else 3)
        for j in range(6 if expr == 'roar' else 3):
            halfw = int(round(tx0 * math.sqrt(max(0.0, 1 - (j / (6.0 if expr == 'roar' else 3.0)) ** 2)) + 2))
            for x in range(cx - halfw, cx + halfw + 1):
                if s.get(x, ty + j) in ('M', '9', 'N'):
                    s.set(x, ty + j, '8' if j > 0 else '9')
        # 위 송곳니 2개 (크게) + 작은 이 2개
        for ox in (-W // 2 + 5, W // 2 - 8):
            for k in range(5 if expr == 'roar' else 4):
                s.set(cx + ox, my + 1 + k, 'T')
                s.set(cx + ox + 1, my + 1 + k, 'T' if k < 4 else 'S')
                s.set(cx + ox + 2, my + 2 + k, 'T' if k < 3 else 'S')
        for ox in (-9, 8):
            for k in range(3):
                s.set(cx + ox, my + 1 + k, 'T')
                s.set(cx + ox + 1, my + 1 + k, 'S')
        # 아래 송곳니 (가운데 양옆 위로 뻗침)
        for ox in (-7, 5):
            for k in range(3):
                s.set(cx + ox, my + Hh - 2 - k, 'T')
                s.set(cx + ox + 1, my + Hh - 2 - k, 'T' if k < 2 else 'S')
        return s
    if expr == 'focus' or expr == 'slam':
        # 사나운 활짝 웃음 (윗니 줄 + 양 끝 송곳니) — 웅크리기·착지 기합
        w = 34 if expr == 'slam' else 26
        for i in range(w):
            t = i / (w - 1)
            x = cx - w // 2 + i
            yy = my + int(round(2.6 * math.sin(math.pi * t) - 1.2))
            s.set(x, yy - 1, 'N')
            s.set(x, yy, 'S' if (i % 6) == 0 else 'T')
            s.set(x, yy + 1, 'S' if (i % 6) == 0 else 'T')
            s.set(x, yy + 2, 'N')
            if 0.22 < t < 0.78:
                s.set(x, yy + 3, 'M')
                s.set(x, yy + 4, 'N')
        for sd in (-1, 1):
            ex = cx + sd * (w // 2 - 2)
            t = ((w // 2 - 2) / float(w - 1)) if sd > 0 else 1 - ((w // 2 - 2) / float(w - 1))
            yy = my + int(round(2.6 * math.sin(math.pi * t) - 1.2))
            s.set(ex, yy + 2, 'T'); s.set(ex, yy + 3, 'T'); s.set(ex, yy + 4, 'T'); s.set(ex, yy + 5, 'S')
        s.set(cx - w // 2 - 1, my - 2, 'N'); s.set(cx + w // 2 + 1, my - 2, 'N')
        return s
    if expr == 'hurt':
        for i in range(14):
            x = cx - 7 + i
            yy = my + (1 if i % 4 in (0, 1) else 0) - (1 if i in (0, 13) else 0)
            s.set(x, yy, 'N'); s.set(x, yy + 1, 'N')
        s.set(cx - 3, my + 2, 'N'); s.set(cx + 2, my + 2, 'N')
        return s
    for i in range(11):
        s.set(cx - 5 + i, my, 'N')
    s.set(cx - 6, my - 1, 'N'); s.set(cx + 5, my - 1, 'N')
    return s


def draw_blush(s, cx, ey, expr='idle'):
    """뺨 홍조 (작은 분홍 점) — 귀여움 포인트."""
    if expr in ('hurt',):
        return s
    for sd in (-1, 1):
        bx = cx + sd * 32
        by = ey + 13
        for (dx, dy) in ((0, 0), (2, 0), (1, 1), (3, 1)):
            x = bx + (dx if sd > 0 else -dx)
            y = by + dy
            if s.get(x, y) not in ('.', 'O', 'K'):
                s.set(x, y, '0')
    return s


def draw_face(s, cx, ey, expr='idle', gap=21, my=None):
    """표정 하나를 얼굴 전체에 그린다."""
    if my is None:
        my = ey + 21
    draw_blush(s, cx, ey, expr)
    for side in (-1, 1):
        draw_eye_full(s, cx + side * gap, ey, side, expr)
        if expr != 'hurt':
            draw_brow(s, cx, ey, side, expr)
    draw_mouth(s, cx, my, expr)
    return s
