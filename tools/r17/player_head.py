# -*- coding: utf-8 -*-
"""라운드 20 플레이어 머리 — 자연스러운 실루엣 · 흘러내리는 앞머리/옆머리 · 생기 있는 눈.

r17/r19 규격(로컬 좌표 x 0..30 · y 1..25 · 프레임 기준점 유지) 그대로이며,
플레이어(`build`)와 NPC 6인(`build_head`)이 같은 머리 생성기를 공유한다.

라운드 20 리파인:
  · 앞머리: 이마를 드러내는 얕은 구간(y 10~12)과 관자놀이·눈썹 위로 흘러내리는 잠긴 머리 락 3개
    (x≈4~5 · 15~16 · 24~25) — 열당 ±1px 이하 웨이브 유지.
  · 옆머리 TAIL: 굵은 기둥 → 볼 옆으로 가늘게 흘러내리며 끝이 뾰족한 잔머리.
  · 머리 광택: 머리띠처럼 보이던 3단 아크 → 왼쪽 위 짧고 부드러운 하이라이트 한 줄(h→J).
  · 눈: 네모난 블록 → 위 눈꺼풀 한 줄 + 2×2 흰 하이라이트 + 아래로 갈수록 밝아지는 둥근 홍채.
  · 입꼬리·홍조 위치 정돈, 턱선 자연스러운 타원.
"""
import math
from r17lib import Spr
from player_pal import PAL

# ---- 기본 두상 (플레이어) ----
DOME_P = (15.4, 12.0, 13.5, 11.2)          # cx, cy, rx, ry — 머리카락 돔
FACE_CX, FACE_CY, FACE_RX, FACE_RY = 16.4, 17.45, 9.2, 8.35
FACE_TOP = 9                               # 얼굴 타원이 시작되는 행

# 앞머리 끝 높이(열별) — 열마다 ±1px 이하.
# 이마가 드러나는 얕은 곳(x≈10~12 · 19~20) / 눈썹 위로 흘러내리는 락(x≈4~5 · 15~16 · 24~25)
FRINGE_P = {
    4: 16, 5: 16, 6: 15, 7: 14, 8: 13, 9: 12, 10: 11, 11: 10, 12: 10, 13: 11, 14: 12,
    15: 13, 16: 13, 17: 12, 18: 11, 19: 10, 20: 10, 21: 10, 22: 11, 23: 11, 24: 12,
    25: 13, 26: 13, 27: 12,
}
# 앞머리 범위 밖 오른쪽 열 — 돔 테두리를 따라 내려가며 마무리
EDGE_R = {28: 11, 29: 10}

# 3/4 측면 옆머리 — 왼쪽 관자놀이에서 볼 옆으로 가늘게 흘러내리며 끝이 좁아지는 잔머리
TAIL = {
    12: (3, 6), 13: (3, 6), 14: (3, 6), 15: (3, 5), 16: (3, 5), 17: (4, 5),
    18: (4, 5), 19: (4, 5), 20: (5, 6), 21: (5, 6), 22: (6, 6), 23: (6, 7), 24: (7, 7),
}

# 눈 — 둥근 홍채 + 위 눈꺼풀 한 줄 + 2×2 흰 하이라이트 (오른쪽·아래는 부드러운 홍채 톤)
EYE_NEAR = """
.EEE.
EWWII
EWWII
EIIii
.Eii.
"""
EYE_FAR = """
.EEE
EWWI
EWWI
EIIi
.Ei.
"""
# 감은 눈 (깜빡임) — 가늘게 내려온 눈꺼풀 (살짝 아치)
EYE_NEAR_BLINK = """
.....
EEEEE
.....
.....
.....
"""
EYE_FAR_BLINK = """
....
EEEE
....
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
"""
EYE_FAR_HURT = """
...E
..E.
.E..
..E.
...E
"""
# 힘준 눈 (공격) — 위 눈꺼풀이 내려온 날카로운 눈
EYE_NEAR_FOCUS = """
.EEE.
EEWWE
EWWII
EIIii
.Eii.
"""
EYE_FAR_FOCUS = """
.EEE
EEWW
EWWI
EIIi
.Ei.
"""


def _in_ell(x, y, cx, cy, rx, ry):
    return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0


def build_head(expr='normal', dome=DOME_P, bangs=None, brows=True, brow_y=13,
               eye_near=None, eye_far=None, mouth='smile', tight_brows=False,
               blink=False, tail=False):
    """머리 하나를 Spr 로 굽는다. 좌표는 r17 머리 로컬(플레이어 18,13 에 붙는 그대로)."""
    cx, cy, rx, ry = dome
    fr = FRINGE_P if bangs is None else bangs

    # ---------- 1) 마스크 ----------
    face = set()
    for y in range(FACE_TOP, 27):
        for x in range(2, 31):
            if _in_ell(x, y, FACE_CX, FACE_CY, FACE_RX, FACE_RY):
                face.add((x, y))
    hair = set()
    for y in range(1, 27):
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
    for y in range(FACE_TOP, 27):
        row = sorted(x for (x, yy) in face if yy == y and (x, y) not in hair)
        if not row:
            continue
        xmax = row[-1]
        for x in row:
            if y == 26:
                c = 's'
            elif x >= xmax:
                c = 's'
            elif x >= xmax - 4:
                c = 'S'
            elif y >= 25:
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
    # 눈: 흰 하이라이트·홍채는 피부 위에 직접, 테두리(E)는 기존 픽셀 위에도 덮는다
    for text, ox, oy in ((near, 10, 15), (far, 19, 15)):
        for j, row in enumerate([r for r in text.split('\n') if r.strip() != '']):
            for i, ch in enumerate(row):
                if ch in '. ':
                    continue
                x, y = ox + i, oy + j
                if (x, y) in hair or (x, y) not in face:
                    continue
                s.set(x, y, ch)

    # 눈썹 — 짧고 부드러운 아치 (가운데가 1px 높다)
    if brows:
        for x in range(9, 12):
            if s.get(x, brow_y) in 'SLstl':
                s.set(x, brow_y, 'r')
        if s.get(10, brow_y - 1) in 'SLstl':
            s.set(10, brow_y - 1, 'r')
        for x in range(19, 22):
            if s.get(x, brow_y) in 'SLstl':
                s.set(x, brow_y, 'r')
        if s.get(20, brow_y - 1) in 'SLstl':
            s.set(20, brow_y - 1, 'r')
        if tight_brows:
            for x in range(9, 12):
                if s.get(x, brow_y + 1) in 'SLstl':
                    s.set(x, brow_y + 1, 'r')

    # 코
    if s.get(19, 20) in 'LSsl':
        s.set(19, 20, 't')

    # 입 — 입꼬리가 살짝 올라간 작은 미소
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
        s.set(15, 21, 'm'); s.set(16, 22, 'm'); s.set(17, 22, 'M'); s.set(18, 22, 'M'); s.set(19, 22, 'm'); s.set(20, 21, 'm')

    # 홍조 — 볼 옆 3px, 아주 부드럽게 (가운데 B, 양 끝 b)
    for x in (9, 10, 11):
        if s.get(x, 23) in 'LSsl':
            s.set(x, 23, 'b' if x in (9, 11) else 'B')
    for x in (21, 22, 23):
        if s.get(x, 23) in 'LSsl':
            s.set(x, 23, 'b' if x in (21, 23) else 'B')

    # ---------- 4) 머리카락 ----------
    for (x, y) in hair:
        c = 'H'
        nx, ny = (x - cx) / rx, (y - cy) / ry
        rd = math.hypot(nx, ny)
        ang = math.degrees(math.atan2(ny, nx))
        if y <= 11:
            # 돔 셰이딩 — 오른쪽·아래 어두운 면(d)
            if rd > 0.87 and ang > -50:
                c = 'd'
            # 왼쪽 위 짧고 부드러운 광택 — 머리띠처럼 보이지 않게 짧은 아크 한 줄에 밝은 점 몇 개
            if -124 <= ang <= -74 and 0.615 <= rd <= 0.685:
                c = 'J'
            if -118 <= ang <= -80 and 0.635 <= rd <= 0.705:
                c = 'G'
            elif -130 <= ang <= -70 and 0.56 <= rd < 0.615:
                c = 'h'
        s.set(x, y, c)

    # ---------- 5) 머리카락 ↔ 피부 경계 ----------
    # 앞머리 끝·옆머리 안쪽: 머리카락 쪽 1px 은 진한 외곽선(O), 그 아래 피부는 한 톤 그림자.
    for (x, y) in sorted(hair):
        if y < 11:
            continue
        touch = None
        for (bx, by) in ((x, y + 1), (x + 1, y), (x - 1, y)):
            if (bx, by) in face and (bx, by) not in hair:
                touch = (bx, by)
                break
        if touch is None:
            continue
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
    img.convert('RGB').save(os.path.join(os.path.dirname(__file__), '_head_v8.png'))
