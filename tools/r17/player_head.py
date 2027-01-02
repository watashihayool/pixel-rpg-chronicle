# -*- coding: utf-8 -*-
"""라운드 21 플레이어·NPC 공용 머리 — 3/4 측면 SD · 자연스러운 레이어드 헤어 · 작은 세로 타원 눈.

라운드 21 전면 재설계:
  · 실루엣: 얼굴이 오른쪽으로 살짝 돌아간 3/4 시점 — 뒤통수(왼쪽)에 볼륨, 앞쪽(오른쪽)은
    얼굴선에 붙는 얇은 옆머리. 라운드 20의 좌우 대칭 둥근 버섯/헬멧 덩어리를 버렸다.
  · 가르마: 왼쪽 위 가르마에서 오른쪽으로 흘러내리는 앞머리 락 3갈래(끝 갈라짐) +
    이마를 드러내는 얕은 구간. 락 아래는 진한 그늘(d/D), 정수리는 부드러운 3톤 셀.
  · 얼굴: 갸름한 둥근 턱선(타원), 작은 세로 타원 눈 3×4(짙은 갈색 눈동자 + 1px 흰 하이라이트),
    은은한 2px 볼 홍조, 작은 미소. 부릅뜬 흰자 동그라미 눈은 없다.
  · 플레이어(player)와 NPC 6인(build_head)이 같은 얼굴·눈·셰이딩 생성기를 공유한다.
"""
import math
from r17lib import Spr
from player_pal import PAL

# ---- 기본 두상 (플레이어) ----
CX, CY, RX, RY = 17.4, 16.5, 8.8, 8.7
FACE_CX = CX                      # 자세 정합(목 중심) 계산용 — 라운드 19 계약
FACE_CY, FACE_RX, FACE_RY = CY, RX, RY
FACE_TOP = 8
HEAD_W, HEAD_H = 32, 28

# 정수리 실루엣 — 열별 머리카락 꼭대기 행 (TOP)
TOP = {3: 10, 4: 8, 5: 6, 6: 5, 7: 4, 8: 3, 9: 2, 10: 1, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0, 16: 1, 17: 1,
       18: 2, 19: 2, 20: 3, 21: 4, 22: 5, 23: 6, 24: 7, 25: 8, 26: 9, 27: 11}

# 앞머리 기본 헤어라인 — 열별로 머리카락이 덮는 마지막 행 (이웃 열 차이 ±1px 이하)
FRINGE_P = {5: 17, 6: 16, 7: 15, 8: 14, 9: 13, 10: 12, 11: 12, 12: 11, 13: 11, 14: 10, 15: 10, 16: 10,
            17: 10, 18: 11, 19: 11, 20: 12, 21: 12, 22: 12, 23: 11, 24: 11, 25: 12, 26: 13, 27: 13}

# 가르마에서 흘러내리는 앞머리 락 (기본 헤어라인 아래로 뻗는 끝 갈라진 머리카락)
LOCKS_P = [
    [(10, 13), (11, 13), (12, 14), (13, 14)],                    # 왼쪽 잔머리 락 — 눈썹 바깥을 살짝 스침
    [(17, 12), (18, 13), (19, 14), (20, 15), (21, 15)],          # 긴 가르마 락 — 먼 쪽 눈썹 위로 대각선
    [(24, 12), (25, 13), (26, 14), (27, 14)],                    # 오른쪽 옆머리 락 — 볼 옆으로 감김
]

# 3/4 뒤통수·옆머리 실루엣 (왼쪽 아래로 흘러내리며 뾰족하게 끝나는 뒷머리)
TAIL = {3: (10, 12), 4: (8, 14), 5: (6, 16), 6: (5, 17), 7: (4, 15), 8: (4, 13)}

# ---- 눈 (작은 세로 타원 · 3×4) ----
EYE_NEAR = """
.E.
EWI
EIi
.E.
"""
EYE_FAR = """
.E.
EWI
EIi
.E.
"""
# 깜빡임 — 가는 눈꺼풀 한 줄
EYE_NEAR_BLINK = """
...
EEE
...
...
"""
EYE_FAR_BLINK = """
...
EEE
...
...
"""
# 힘준 눈 (공격) — 윗 눈꺼풀이 내려온 또렷한 눈
EYE_NEAR_FOCUS = """
EEE
EWI
EIi
.E.
"""
EYE_FAR_FOCUS = """
EEE
EWI
EIi
.E.
"""
# 피격 >< 눈
EYE_NEAR_HURT = """
E..
.EE
E..
"""
EYE_FAR_HURT = """
..E
EE.
..E
"""

FC = set('LSst')

EYE_OFF_N = (12, 16)         # 근쪽 눈 좌상단
EYE_OFF_F = (21, 16)         # 먼 쪽 눈 좌상단


def _in_ell(x, y, cx, cy, rx, ry):
    return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0


def hair_mask(top=None, fringe=None, locks=None, tail=None, extra=None):
    top = TOP if top is None else top
    fringe = FRINGE_P if fringe is None else fringe
    locks = LOCKS_P if locks is None else locks
    tail = TAIL if tail is None else tail
    m = set()
    for x in fringe:
        if x not in top:
            continue
        bot = fringe[x]
        for lk in locks:
            for lx, ly in lk:
                if lx == x:
                    bot = max(bot, ly)
        for y in range(top[x], bot + 1):
            m.add((x, y))
    for x, (y0, y1) in tail.items():
        for y in range(y0, y1 + 1):
            m.add((x, y))
    if extra:
        m |= set(extra)
    return m


# 정수리 위로 살짝 돌출된 잔머리(삐침) — 실루엣에 생기를 준다
AHOGE_P = {(17, 0), (18, 0), (19, 0), (20, 0), (21, 1)}


def face_mask(cx=CX, cy=CY, rx=RX, ry=RY, top=FACE_TOP, bottom=26):
    f = set()
    for y in range(top, bottom):
        for x in range(0, 32):
            if _in_ell(x, y, cx, cy, rx, ry):
                f.add((x, y))
    return f


def _stamp_eye(s, text, ox, oy):
    for j, row in enumerate([r for r in text.split('\n') if r.strip() != '']):
        for i, ch in enumerate(row):
            if ch in '. ':
                continue
            x, y = ox + i, oy + j
            if s.get(x, y) in FC:
                s.set(x, y, ch)


def build_head(expr='normal', dome=None, bangs=None, brows=True, brow_y=13,
               eye_near=None, eye_far=None, mouth='smile', tight_brows=False,
               blink=False, tail=True, top=None, fringe=None, locks=None, tailmap=None,
               extra_hair=None, hair_on=True, eye_n=None, eye_f=None,
               skin='LSst', shadow=True, outline=True):
    """머리 하나를 Spr 로 굽는다 (플레이어·NPC 6인 공용).
    좌표는 라운드 17 머리 로컬(플레이어 hx=18, hy=13 에 붙는 그대로)."""
    top = TOP if top is None else top
    fringe = FRINGE_P if fringe is None else fringe
    locks = LOCKS_P if locks is None else locks
    tailmap = TAIL if tailmap is None else tailmap
    fx = FACE_RX if dome is None else dome[2]
    fy = FACE_RY if dome is None else dome[3]
    fcx = FACE_CX if dome is None else dome[0]
    fcy = FACE_CY if dome is None else dome[1]
    eye_n = EYE_OFF_N if eye_n is None else eye_n
    eye_f = EYE_OFF_F if eye_f is None else eye_f

    h0 = hair_mask(top, fringe, locks, tailmap, extra_hair) if hair_on else set()
    if hair_on and top is TOP:
        h0 |= AHOGE_P
    face = face_mask(fcx, fcy, fx, fy) - h0

    s = Spr()
    # ---------- 1) 얼굴 피부 ----------
    for (x, y) in face:
        s.set(x, y, 'L')
    ys = sorted({y for _, y in face})
    for y in ys:
        row = sorted(x for (x, yy) in face if yy == y)
        xr = row[-1]
        for x in row:
            c = 'L'
            if x >= xr - 1:
                c = 'S'                 # 오른쪽(먼 쪽) 그늘
            if y >= 24:
                c = 'S'                 # 턱 밑 그늘
            if y == 25 or (y == 24 and x >= xr - 5):
                c = 's'                 # 턱선 끝단
            s.set(x, y, c)

    # ---------- 2) 머리카락 ----------
    for (x, y) in h0:
        c = 'H'
        if x in top:
            # 정수리 왼쪽 크라운의 부드러운 밝은 면 (가로 띠처럼 보이지 않게 왼쪽에서 오른쪽으로 좁아지며 끊김)
            if y - top[x] <= 1 and 8 <= x <= 20:
                c = 'h'
            if y - top[x] == 2 and 6 <= x <= 16:
                c = 'h'
        # 뒤통수(얼굴 뒤) 그늘 — 한 덩어리로
        if x <= 6 and y >= 9:
            c = 'd'
        if x <= 4 and y >= 7:
            c = 'd'
        # 먼 쪽 관자놀이 그늘
        if x >= 25 and y >= 8:
            c = 'd'
        # 락 아래·머리 끝 그늘
        bot = fringe.get(x)
        if bot is not None:
            for lk in locks:
                for lx, ly in lk:
                    if lx == x:
                        bot = max(bot, ly)
            if y == bot and y >= 10:
                c = 'd'
        if x in tailmap and y == tailmap[x][1]:
            c = 'd'
        s.set(x, y, c)
    # 가르마 — 왼쪽 정수리에서 관자놀이로 가는 어두운 결
    for (x, y) in [(10, 3), (9, 4), (9, 5), (8, 6), (8, 7), (7, 8)]:
        if (x, y) in h0:
            s.set(x, y, 'd')
    # 흘러내리는 결을 따라가는 짧은 하이라이트
    for (x, y, c) in [(11, 1, 'J'), (12, 1, 'J'), (13, 1, 'G'), (14, 1, 'G'), (15, 1, 'G'),
                      (12, 2, 'J'), (13, 2, 'J'), (14, 2, 'J'), (15, 2, 'h'), (16, 3, 'J'), (17, 2, 'h')]:
        if (x, y) in h0:
            s.set(x, y, c)
    # 락 안쪽 결 (락이 갈라지는 경계에 어두운 한 줄)
    for (x, y) in [(11, 12), (11, 13), (12, 13), (18, 12), (19, 13), (20, 14), (21, 14),
                   (25, 12), (26, 13), (27, 13)]:
        if (x, y) in h0 and s.get(x, y) in 'Hh':
            s.set(x, y, 'd')

    # 머리카락 → 피부 드리운 그림자
    if shadow:
        for (x, y) in list(s.px.keys()):
            if y < FACE_TOP:
                continue
            if s.get(x, y) == 'L' and s.get(x, y - 1) in 'HhdDJGO':
                s.set(x, y, 'S')

    # ---------- 3) 실루엣 외곽선 (1px 셀렉티브) ----------
    if outline:
        outline_map = {}
        for (x, y) in list(s.px.keys()):
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                q = (x + dx, y + dy)
                if q in s.px or q[1] > 25 or q[1] < 0:
                    continue
                src = s.get(x, y)
                col = 'O' if src in 'HhdDJG' else 'o'
                prev = outline_map.get(q)
                if prev is None or (prev == 'o' and col == 'O'):
                    outline_map[q] = col
        for (x, y), c in outline_map.items():
            s.set(x, y, c)

    # ---------- 4) 이목구비 ----------
    near = eye_near if eye_near is not None else EYE_NEAR
    far = eye_far if eye_far is not None else EYE_FAR
    hide_brows = False
    if blink or expr == 'blink':
        near, far = EYE_NEAR_BLINK, EYE_FAR_BLINK
    elif expr == 'hurt':
        near, far = EYE_NEAR_HURT, EYE_FAR_HURT
        hide_brows = True
    elif expr in ('focus', 'shout'):
        near, far = (EYE_NEAR_FOCUS if eye_near is None else eye_near), (EYE_FAR_FOCUS if eye_far is None else eye_far)
    _stamp_eye(s, near, eye_n[0], eye_n[1])
    _stamp_eye(s, far, eye_f[0], eye_f[1])

    if brows and not hide_brows and expr not in ('blink', 'hurt'):
        by = brow_y
        for x in (eye_n[0] - 1, eye_n[0], eye_n[0] + 1, eye_n[0] + 2):
            if s.get(x, by) in FC:
                s.set(x, by, 'r')
        for x in (eye_f[0] - 1, eye_f[0], eye_f[0] + 1, eye_f[0] + 2):
            if s.get(x, by) in FC:
                s.set(x, by, 'r')
        if tight_brows:
            for x in (eye_n[0] - 1, eye_n[0], eye_n[0] + 1, eye_n[0] + 2):
                if s.get(x, by + 1) in FC:
                    s.set(x, by + 1, 'r')
    elif brow_y is not None and brows and hide_brows:
        pass

    # 코 — 작은 1px 그림자
    if s.get(19, 20) in FC:
        s.set(19, 20, 't')

    # 입 — 작은 미소
    if expr == 'shout':
        for (x, y, c) in [(17, 21, 'M'), (18, 21, 'm'), (19, 21, 'm'), (20, 21, 'M'),
                          (17, 22, 'M'), (18, 22, 'M'), (19, 22, 'M'), (20, 22, 'M')]:
            if s.get(x, y) in FC:
                s.set(x, y, c)
    elif expr == 'hurt':
        for (x, y, c) in [(17, 22, 'M'), (18, 21, 'M'), (19, 21, 'M'), (20, 22, 'M')]:
            if s.get(x, y) in FC:
                s.set(x, y, c)
    elif expr == 'focus':
        for (x, y, c) in [(17, 21, 'm'), (18, 22, 'M'), (19, 22, 'M'), (20, 21, 'm')]:
            if s.get(x, y) in FC:
                s.set(x, y, c)
    elif mouth == 'grin':
        for (x, y, c) in [(16, 21, 'm'), (17, 21, 'M'), (18, 21, 'M'), (19, 21, 'M'), (20, 21, 'M'), (21, 21, 'm'),
                          (17, 22, 'm'), (18, 22, 'm'), (19, 22, 'm'), (20, 22, 'm')]:
            if s.get(x, y) in FC:
                s.set(x, y, c)
    elif mouth == 'flat':
        for (x, y, c) in [(17, 22, 'M'), (18, 22, 'M'), (19, 22, 'M')]:
            if s.get(x, y) in FC:
                s.set(x, y, c)
    elif mouth == 'smile':
        for (x, y, c) in [(16, 21, 'm'), (17, 22, 'm'), (18, 22, 'M'), (19, 22, 'M'), (20, 22, 'm'), (21, 21, 'm')]:
            if s.get(x, y) in FC:
                s.set(x, y, c)

    # 볼 홍조 — 은은한 2px
    for (x, y, c) in [(10, 20, 'B'), (11, 20, 'B'), (23, 20, 'B'), (24, 20, 'B')]:
        if s.get(x, y) in FC:
            s.set(x, y, c)
    return s


def build(expr='normal'):
    return build_head(expr=expr)


if __name__ == '__main__':
    import os
    s = build()
    img = s.to_image(PAL, 12, grid=False)
    img.convert('RGB').save(os.path.join(os.path.dirname(__file__), '_head_v21.png'))
