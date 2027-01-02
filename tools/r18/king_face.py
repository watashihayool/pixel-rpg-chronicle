# -*- coding: utf-8 -*-
"""라운드 20 킹 슬라임 얼굴 — 단순하고 강렬한 킹슬라임 얼굴.

금빛 링 눈·적흑 홍채·볼 홍조·굵은 눈썹을 덜어내고,
연노랑 흰자 + 진한 눈동자 + 작은 흰 하이라이트의 단순한 눈과 표정만 남긴다.
  idle   : 동그란 눈 + 여유로운 미소(작은 송곳니)
  focus  : 살짝 좁힌 눈 + 단정한 미소 (웅크리기)
  slam   : 좁힌 눈 + 활짝 벌린 기합 입 (내려찍기)
  jump   : 동그란 눈 + 작은 동그란 입 (도약)
  roar   : 좁힌 눈 + 크게 벌린 아가리 (1→2 분열 컷신)
  hurt   : 연노랑 `><` 눈 + 물결 입
"""


def _set(s, x, y, ch, ok='.O'):
    if s.get(x, y) in ok:
        return
    s.set(x, y, ch)


def _eye(s, ex, ey, side, expr='idle'):
    """단순한 타원 눈 — 연노랑 흰자(f) + 아래 그늘(E) + 진한 눈동자(P) + 2×2 흰 하이라이트(W)."""
    rx, ry = 6.9, 8.0
    # 눈꺼풀: (윗선 기본 cut, 안쪽으로 더 내려오는 기울기 slant) — 사나운 눈은 윗선을 살짝 비스듬히 덮는다
    lid0, lidS = {'idle': (0.9, 0.5), 'focus': (2.2, 1.5), 'slam': (2.6, 1.7), 'jump': (0.0, 0.0), 'roar': (2.8, 1.9)}.get(expr, (0.9, 0.5))
    eye = {}
    for dy in range(-9, 10):
        for dx in range(-9, 10):
            u, v = dx / rx, dy / ry
            if u * u + v * v > 1.0:
                continue
            inner = (-dx * side) / rx            # +1 = 얼굴 안쪽(콧등 쪽)
            topcut = -ry + lid0 + lidS * inner
            if dy < topcut:
                continue
            eye[(ex + dx, ey + dy)] = True
    for (x, y) in eye:
        s.set(x, y, 'f')
    # 흰자 아래 그늘 (아래 2행)
    for (x, y) in eye:
        if (x, y + 1) not in eye or (x, y + 2) not in eye:
            s.set(x, y, 'E')
    # 눈동자 — 살짝 아래·앞을 본다
    prx, pry = (2.9, 4.0) if expr in ('focus', 'slam', 'roar') else (3.5, 4.5)
    pcx, pcy = ex, ey + 1
    for dy in range(-5, 6):
        for dx in range(-5, 6):
            if (dx / prx) ** 2 + (dy / pry) ** 2 <= 1.0 and (pcx + dx, pcy + dy) in eye:
                s.set(pcx + dx, pcy + dy, 'P')
    # 2×2 흰 하이라이트 (왼쪽 위)
    for (dx, dy) in ((-2, -3), (-1, -3), (-2, -2), (-1, -2)):
        if s.get(pcx + dx, pcy + dy) == 'P':
            s.set(pcx + dx, pcy + dy, 'W')
    return s


def _eye_hurt(s, ex, ey, side):
    """> < 찡그린 눈 — 진짜 셰브런(꺾쇠) 두 팔을 연노랑 3px 굵기로 (어두운 몸통 위에서도 또렷하게)."""
    d = 1 if side < 0 else -1      # 왼쪽 눈은 오른쪽을 가리키는 '>', 오른쪽 눈은 '<'
    for j in range(-4, 5):
        base = -3 + int(round((4 - abs(j)) * 1.4))
        for th in range(3):
            s.set(ex + d * (base + th), ey + j, 'f')
    return s


def _tooth(s, x, y, h=2, w=1):
    for j in range(h):
        for i in range(w):
            if s.get(x + i, y + j) == 'O':
                s.set(x + i, y + j, 'f')
    return s


def _mouth(s, cx, my, expr='idle'):
    if expr == 'idle':
        # 여유로운 미소 — 얇은 곡선 + 작은 송곳니 1개
        w = 9
        for dx in range(-w, w + 1):
            t = dx / float(w)
            yy = my + int(round(1.9 * (1 - t * t)))
            s.set(cx + dx, yy, 'O')
            if abs(dx) <= 5:
                s.set(cx + dx, yy + 1, 'O')
        s.set(cx - 5, my + 2, 'f'); s.set(cx - 5, my + 3, 'f')
        return s
    if expr == 'focus':
        w = 6
        for dx in range(-w, w + 1):
            t = dx / float(w)
            yy = my + int(round(1.6 * (1 - t * t)))
            s.set(cx + dx, yy, 'O')
            if abs(dx) <= 3:
                s.set(cx + dx, yy + 1, 'O')
        s.set(cx + 4, my + 1, 'f'); s.set(cx + 4, my + 2, 'f')
        return s
    if expr == 'slam':
        # 활짝 벌린 기합 입 — 타원 아가리 + 양끝 송곳니 + 혀
        rx, ry = 13.5, 7.0
        cy = my + 4
        for dy in range(-9, 10):
            for dx in range(-16, 17):
                if (dx / rx) ** 2 + (dy / ry) ** 2 <= 1.0:
                    s.set(cx + dx, cy + dy, 'O')
        for dy in range(-9, 10):
            for dx in range(-16, 17):
                if s.get(cx + dx, cy + dy) != 'O':
                    continue
                if (dx / 8.0) ** 2 + ((dy - 3.8) / 2.9) ** 2 <= 1.0:
                    s.set(cx + dx, cy + dy, 'T')
        for sd in (-1, 1):
            _tooth(s, cx + sd * 10 - (1 if sd > 0 else 0), cy - 5, h=3, w=2)
            _tooth(s, cx + sd * 4 - (1 if sd > 0 else 0), cy - 7, h=2, w=2)
        return s
    if expr == 'jump':
        # 신나서 벌린 동그란 입 — 또렷한 아가리 + 혀 + 작은 송곳니 2개
        rx, ry = 5.6, 6.2
        cy = my + 3
        for dy in range(-8, 9):
            for dx in range(-8, 9):
                if (dx / rx) ** 2 + (dy / ry) ** 2 <= 1.0:
                    s.set(cx + dx, cy + dy, 'O')
        for dy in range(-8, 9):
            for dx in range(-8, 9):
                if s.get(cx + dx, cy + dy) == 'O' and (dx / 3.4) ** 2 + ((dy - 2.4) / 2.6) ** 2 <= 1.0:
                    s.set(cx + dx, cy + dy, 'T')
        for sd in (-1, 1):
            _tooth(s, cx + sd * 4 - (1 if sd > 0 else 0), cy - 5, h=2, w=1)
        return s
    if expr == 'roar':
        # 크게 벌린 아가리 (1→2 분열 컷신) — 단순 타원 + 위쪽 이 4개 + 양끝 송곳니 + 혀
        rx, ry = 19.5, 10.5
        cy = my + 4
        for dy in range(-12, 13):
            for dx in range(-22, 23):
                if (dx / rx) ** 2 + (dy / ry) ** 2 <= 1.0:
                    s.set(cx + dx, cy + dy, 'O')
        for dy in range(-12, 13):
            for dx in range(-22, 23):
                if s.get(cx + dx, cy + dy) == 'O' and (dx / 11.0) ** 2 + ((dy - 5.8) / 4.0) ** 2 <= 1.0:
                    s.set(cx + dx, cy + dy, 'T')
        for sd in (-1, 1):
            _tooth(s, cx + sd * 15 - (1 if sd > 0 else 0), cy - 6, h=4, w=2)
            _tooth(s, cx + sd * 9 - (1 if sd > 0 else 0), cy - 8, h=2, w=2)
            _tooth(s, cx + sd * 3 - (1 if sd > 0 else 0), cy - 10, h=2, w=2)
        return s
    if expr == 'hurt':
        for i in range(13):
            dx = -6 + i
            yy = my + 2 + (1 if (i // 2) % 2 else 0)
            s.set(cx + dx, yy, 'f'); s.set(cx + dx, yy + 1, 'f')
        return s
    return s


def draw_face(s, cx, ey, expr='idle', gap=22, my=None):
    if my is None:
        my = ey + 21
    for side in (-1, 1):
        ex = cx + side * gap
        if expr == 'hurt':
            _eye_hurt(s, ex, ey, side)
        else:
            _eye(s, ex, ey, side, expr)
    _mouth(s, cx, my, expr)
    return s
