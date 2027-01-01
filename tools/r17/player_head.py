# -*- coding: utf-8 -*-
"""라운드 19 플레이어 머리 — 매끄러운 타원 실루엣 · 정돈된 앞머리 웨이브 · 광택 아크 · 부드러운 눈.

r17 규격(로컬 좌표 x 0..30 · y 1..25 · 프레임 기준점 유지) 그대로이며,
플레이어(`build`)와 NPC 6인(`build_head`)이 같은 머리 생성기를 공유한다.
"""
import math
from r17lib import Spr
from player_pal import PAL

# ---- 기본 두상 (플레이어) ----
DOME_P = (15.4, 12.0, 13.5, 11.2)          # cx, cy, rx, ry — 머리카락 돔
FACE_CX, FACE_CY, FACE_RX, FACE_RY = 16.4, 17.35, 9.2, 8.2
FACE_TOP = 9                               # 얼굴 타원이 시작되는 행

# 앞머리 끝 높이(열별) — 열마다 ±1px 이하로만 변하는 부드러운 웨이브.
# 깊은 곳(모발 끝) x≈5 · 12~13 · 20, 얕은 곳(이마 드러남) x≈9~10 · 16~17 · 23~24.
FRINGE_P = {
    4: 17, 5: 17, 6: 16, 7: 15, 8: 14, 9: 13, 10: 12, 11: 11, 12: 11, 13: 12, 14: 13,
    15: 14, 16: 15, 17: 14, 18: 13, 19: 12, 20: 12, 21: 13, 22: 14, 23: 15, 24: 14,
    25: 13, 26: 12, 27: 11,
}
# 앞머리 범위 밖 오른쪽 열 — 돔 테두리를 따라 내려가며 마무리
EDGE_R = {28: 11, 29: 10}

# 3/4 측면 옆머리(왼쪽 볼 앞으로 흘러내리는 머리 띀) — 행별 [왼끝, 오른끝]
TAIL = {
    12: (3, 7), 13: (3, 7), 14: (3, 6), 15: (3, 6), 16: (3, 6), 17: (3, 6),
    18: (4, 6), 19: (4, 6), 20: (4, 6), 21: (5, 7), 22: (5, 7), 23: (6, 8), 24: (7, 8),
}

EYE_NEAR = """
.EEE.
EWWEE
EWWII
EEIII
.EiEE
..i..
"""
EYE_FAR = """
.EEE
EWWE
EWWI
EEII
.EiE
..i.
"""
# 감은 눈 (깜빡임) — 가늘게 내려온 눈꺼풀
EYE_NEAR_BLINK = """
.....
.....
EEEEE
E...E
.....
.....
"""
EYE_FAR_BLINK = """
....
....
EEEE
E..E
....
....
"""
# 피격 >< 눈
EYE_NEAR_HURT = """
E...
.E..
..E.
.E..
E...
....
"""
EYE_FAR_HURT = """
...E
..E.
.E..
..E.
...E
....
"""
# 힘준 눈 (공격) — 위 눈꺼풀이 내려온 날카로운 눈
EYE_NEAR_FOCUS = """
.EEE.
EEEEE
EWWEE
EEIII
.EiEE
..i..
"""
EYE_FAR_FOCUS = """
.EEE
EEEE
EWWE
EEII
.EiE
..i.
"""


def _in_ell(x, y, cx, cy, rx, ry):
    return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0


def build_head(expr='normal', dome=DOME_P, bangs=None, brows=True, brow_y=14,
               eye_near=None, eye_far=None, mouth='smile', tight_brows=False,
               blink=False, tail=False):
    """머리 하나를 Spr 로 굽는다. 좌표는 r17 머리 로컬(플레이어 18,13 에 붙는 그대로)."""
    cx, cy, rx, ry = dome
    fr = FRINGE_P if bangs is None else bangs

    # ---------- 1) 마스크 ----------
    face = set()
    for y in range(FACE_TOP, 26):
        for x in range(2, 31):
            if _in_ell(x, y, FACE_CX, FACE_CY, FACE_RX, FACE_RY):
                face.add((x, y))
    hair = set()
    for y in range(1, 26):
        for x in range(1, 31):
            if not _in_ell(x, y, cx, cy, rx, ry):
                continue
            if x in fr:
                lim = fr[x]
            elif x > 27:
                lim = EDGE_R.get(x, 8)
            else:
                lim = 99               # 왼쪽 가장자리(2~3열)는 돔 그대로
            if y <= lim:
                hair.add((x, y))
    if tail:
        for y, (x0, x1) in TAIL.items():
            for x in range(x0, x1 + 1):
                hair.add((x, y))

    s = Spr()
    # ---------- 2) 얼굴 피부 ----------
    for y in range(FACE_TOP, 26):
        row = sorted(x for (x, yy) in face if yy == y and (x, y) not in hair)
        if not row:
            continue
        xmax = row[-1]
        for x in row:
            if y == 25:
                c = 's' if x >= xmax else 'S'
            elif x >= xmax:
                c = 's'
            elif x >= xmax - 4:
                c = 'S'
            elif y >= 24:
                c = 'S'
            else:
                c = 'L'
            s.set(x, y, c)

    # ---------- 3) 이목구비 ----------
    near = eye_near if eye_near is not None else EYE_NEAR
    far = eye_far if eye_far is not None else EYE_FAR
    if blink:
        near, far, brows = EYE_NEAR_BLINK, EYE_FAR_BLINK, False
    elif expr == 'blink':
        near, far = EYE_NEAR_BLINK, EYE_FAR_BLINK
    elif expr == 'hurt':
        near, far, brows = EYE_NEAR_HURT, EYE_FAR_HURT, False
    elif expr in ('focus', 'shout'):
        near, far = EYE_NEAR_FOCUS, EYE_FAR_FOCUS

    def patch(text, ox, oy, only_over_skin=True):
        """피부(또는 이목구비) 위에만 덧칠 — 머리카락은 건드리지 않는다."""
        for j, row in enumerate([r for r in text.split('\n') if r.strip() != '']):
            for i, ch in enumerate(row):
                if ch in '. ':
                    continue
                x, y = ox + i, oy + j
                if (x, y) in hair or (x, y) not in face:
                    continue
                if only_over_skin and s.get(x, y) not in 'LSsltb':
                    continue
                s.set(x, y, ch if ch not in 'XY' else s.get(x, y))

    if expr in ('blink', 'hurt') or blink:
        # 감은/찡그린 눈은 눈 영역을 먼저 비운다
        for x in range(9, 15):
            for y in range(15, 21):
                if s.get(x, y) in 'EIiWw':
                    s.set(x, y, 'S')
        for x in range(19, 24):
            for y in range(15, 21):
                if s.get(x, y) in 'EIiWw':
                    s.set(x, y, 'S')
    # 눈: 흰 하이라이트·아이리스는 피부 위에 직접, 테두리(E)는 기존 픽셀 위에도 덮는다
    for text, ox, oy in ((near, 10, 15), (far, 19, 15)):
        for j, row in enumerate([r for r in text.split('\n') if r.strip() != '']):
            for i, ch in enumerate(row):
                if ch in '. ':
                    continue
                x, y = ox + i, oy + j
                if (x, y) in hair or (x, y) not in face:
                    continue
                s.set(x, y, ch)

    # 눈썹 — 살짝 아치형(바깥쪽이 1px 높다)
    if brows:
        for x in range(9, 14):
            c = s.get(x, brow_y)
            if c in 'SLstl':
                s.set(x, brow_y, 'r')
        for x in range(19, 23):
            c = s.get(x, brow_y)
            if c in 'SLstl':
                s.set(x, brow_y, 'r')
        if tight_brows:
            for x in range(9, 14):
                if s.get(x, brow_y + 1) in 'SLstl':
                    s.set(x, brow_y + 1, 'r')

    # 코
    if s.get(19, 20) in 'LSsl':
        s.set(19, 20, 't')

    # 입
    if mouth == 'grin':
        s.set(16, 22, 'M'); s.set(17, 22, 'm'); s.set(18, 22, 'm'); s.set(19, 22, 'M')
        s.set(17, 23, 'M'); s.set(18, 23, 'M')
    elif expr == 'shout':
        for x in range(16, 21):
            if s.get(x, 21) in 'SLsl':
                s.set(x, 21, 'M')
        for x in range(16, 21):
            if s.get(x, 22) in 'SLsl':
                s.set(x, 22, 'm' if x in (17, 18, 19) else 'M')
        for x in range(17, 20):
            if s.get(x, 23) in 'SLsl':
                s.set(x, 23, 'M')
    elif expr == 'hurt':
        s.set(17, 22, 'M'); s.set(18, 21, 'M'); s.set(19, 22, 'M')
    elif expr == 'focus':
        s.set(17, 22, 'M'); s.set(18, 22, 'M')
    elif mouth == 'smile':
        s.set(16, 22, 'm'); s.set(17, 22, 'M'); s.set(18, 22, 'M'); s.set(19, 22, 'm')

    # 홍조 — 부드럽게 4px(양 끝 b, 가운데 B)
    for x in (9, 10, 11, 12):
        if s.get(x, 21) in 'LSsl':
            s.set(x, 21, 'b' if x in (9, 12) else 'B')
    for x in (21, 22, 23, 24):
        if s.get(x, 21) in 'LSsl':
            s.set(x, 21, 'b' if x in (21, 24) else 'B')

    # ---------- 4) 머리카락 ----------
    for (x, y) in hair:
        c = 'H'
        nx, ny = (x - cx) / rx, (y - cy) / ry
        rd = math.hypot(nx, ny)
        ang = math.degrees(math.atan2(ny, nx))
        if y <= 10:
            # 돔 셰이딩 — 오른쪽·아래 어두운 면(d)
            if rd > 0.86 and ang > -58:
                c = 'd'
            # 광택 아크: 머리 윗면을 가로지르는 3단 아크 — 바깥 h → J → 심지 G
            if -150 <= ang <= -36 and 0.60 <= rd <= 0.80:
                if -118 <= ang <= -60 and 0.655 <= rd <= 0.735:
                    c = 'G'
                elif -134 <= ang <= -46 and 0.625 <= rd <= 0.765:
                    c = 'J'
                else:
                    c = 'h'
        s.set(x, y, c)

    # ---------- 5) 머리카락 ↔ 피부 경계 ----------
    # 앞머리 끝·옆머리 안쪽: 머리카락 쪽 1px 은 진한 외곽선(O), 그 아래 피부는 한 톤 그림자.
    for (x, y) in sorted(hair):
        if y < 11:
            continue
        below = [(x, y + 1), (x - 1, y), (x + 1, y), (x, y - 1)]
        touch = None
        for (bx, by) in ((x, y + 1), (x + 1, y), (x - 1, y)):
            if (bx, by) in face and (bx, by) not in hair:
                touch = (bx, by)
                break
        if touch is None:
            continue
        # 왼쪽 옆머리 띀의 바깥쪽 절반은 피부와 안 닿지만 안쪽 끝은 외곽선
        if y >= 11:
            s.set(x, y, 'O')
        bx, by = touch
        cur = s.get(bx, by)
        if cur == 'L':
            s.set(bx, by, 'S')
        elif cur == 'S':
            s.set(bx, by, 's')

    # ---------- 6) 실루엣 외곽선 (1px, 셀렉티브) ----------
    outline = {}
    for (x, y) in list(s.px.keys()):
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (x + dx, y + dy)
            if q in s.px or q[1] > 25 or q[1] < 0:
                continue
            src = s.get(x, y)
            col = 'O' if src in 'HhdDJG' else 'o'
            prev = outline.get(q)
            if prev is None or (prev == 'o' and col == 'O'):
                outline[q] = col
    for (x, y), c in outline.items():
        if s.get(x, y) == '.':
            s.set(x, y, c)
    return s


def build(expr='normal'):
    return build_head(expr=expr, dome=DOME_P, bangs=FRINGE_P, tail=True)


if __name__ == '__main__':
    import os
    s = build()
    img = s.to_image(PAL, 10, grid=False)
    img.convert('RGB').save(os.path.join(os.path.dirname(__file__), '_head_v7.png'))
