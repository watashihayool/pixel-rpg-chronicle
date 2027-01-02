# -*- coding: utf-8 -*-
"""라운드 22 플레이어·NPC 공용 머리 — '머리·목·몸통 일체화' 재설계.

라운드 21의 3/4 SD 얼굴·작은 세로 타원 눈 문법은 그대로 두고, 라운드 22에서
  · 실루엣: 두개골 타원 돔(정수리 y=2·가운데 22칸)을 먼저 잡고, 그 위에서 정수리 → 뒷머리 →
    목선(nape)으로 자연스럽게 감싸 내려오는 헤어. 왼쪽 뒤통수의 '가발처럼 튀어나온 덩어리'
    (라운드 21의 x=3..6 TAIL)를 없애고, 뒷머리 끝은 턱 뒤(목선)로 얇게 흘러내린다.
  · 가르마: 왼쪽 가르마(x≈11)에서 오른쪽으로 흘러내리는 앞머리 — 이마를 살려 눈썹 위(y11~12)에
    머리선을 두고, 눈썹 사이(15..19)로 가운데 잔머리 한 갈래만 아래로 내려온다. 먼 쪽(오른쪽)
    옆머리는 볼 옆(y17)까지 자연스럽게 감싼다.
  · 목 기준점(CHIN_CX, CHIN_Y)에서 목덜미로 이어지는 턱 위치를 명시하고, `tilt`(정수리 가로
    시어 px)로 머리가 몸통의 기울기·관성을 따라 함께 기운다. 픽셀 리샘플 없이 행별 가로 이동만
    하므로 픽셀 격자가 그대로 유지된다.
  · 플레이어(player)와 NPC 6인(build_head)이 같은 얼굴·눈·셰이딩·기울기 생성기를 공유한다.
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

# 턱·목 기준점 (머리 로컬) — 머리 기울기(tilt)의 회전축이자 목 기둥이 닿는 자리
CHIN_CX, CHIN_Y = 17.4, 24.6

# 정수리 실루엣 — 두개골 돔 타원(중심 17.0,13.6 · 반지름 11.4)을 부드럽게 딴 열별 꼭대기 행 (TOP)
#   왼쪽(뒤통수)은 살짝 넓고 오른쪽(얼굴 쪽)은 살짝 감아 내려오는 3/4 돔.
TOP = {5: 13, 6: 11, 7: 8, 8: 6, 9: 5, 10: 4, 11: 3, 12: 3, 13: 2, 14: 2, 15: 2, 16: 2, 17: 2, 18: 2,
       19: 3, 20: 3, 21: 4, 22: 5, 23: 6, 24: 8, 25: 9, 26: 10, 27: 11}

# 앞머리 기본 헤어라인 — 열별로 머리카락이 덮는 마지막 행 (이웃 열 차이 ±1px 이하)
#   눈썹(y=13) 위로 이마를 살리고, 오른쪽 옆머리만 볼 옆(y17)으로 감아 내린다.
FRINGE_P = {5: 14, 6: 14, 7: 15, 8: 16, 9: 15, 10: 14, 11: 13, 12: 12, 13: 11, 14: 11, 15: 11, 16: 11,
            17: 11, 18: 11, 19: 11, 20: 11, 21: 11, 22: 12, 23: 12, 24: 13, 25: 14, 26: 15, 27: 16}

# 가르마에서 흘러내리는 앞머리 락 (기본 헤어라인 아래로 뻗는 끝 갈라진 머리카락)
LOCKS_P = [
    [(10, 15), (11, 14)],                            # 왼쪽 관자놀이 잔머리 — 귀 앞까지
    [(15, 12), (16, 13), (17, 14), (18, 14), (19, 13)],   # 왼쪽 가르마에서 오른쪽으로 쓸려 내린 앞머리 끝
    [(24, 15), (25, 16), (26, 17), (27, 18)],        # 오른쪽 옆머리 락 — 볼 옆으로 감김
]

# 뒷머리·목선 — 뒤통수에서 목덜미로 얇게 흘러내리는 머리 끝 (x: (y0, y1))
TAIL = {6: (13, 15), 7: (15, 18), 8: (18, 21), 9: (19, 20)}

# 정수리 위로 살짝 돌출된 잔머리(삐침) — 가운데에서 오른쪽으로 짧게 눕는다
AHOGE_P = {(18, 1), (19, 1), (20, 1)}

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
        if x not in top:
            continue
        for y in range(y0, y1 + 1):
            m.add((x, y))
    if extra:
        m |= set(extra)
    return m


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


def tilt_sprite(spr, tilt, pivot=None, top_y=None):
    """머리(또는 머리에 얹는 보호구/모자)를 턱·목 기준점으로 기울인다.
    tilt = 정수리(가장 위 행)가 목 기준점보다 가로로 얼마나 더 나가는지(px, +면 오른쪽).
    픽셀을 다시 리샘플하지 않고 행마다 정수 px 만큼 가로로만 밀어(시어) 픽셀 격자를 지킨다."""
    if not tilt:
        return spr
    px, py = pivot if pivot is not None else (CHIN_CX, CHIN_Y)
    span = max(1.0, (py - (top_y if top_y is not None else 2.0)))
    out = Spr()
    for (x, y), c in spr.px.items():
        t = (py - y) / span
        if t <= 0:
            dx = 0
        elif t >= 1:
            dx = int(round(tilt))
        else:
            dx = int(round(tilt * t))
        out.set(x + dx, y, c)
    return out


def build_head(expr='normal', dome=None, bangs=None, brows=True, brow_y=13,
               eye_near=None, eye_far=None, mouth='smile', tight_brows=False,
               blink=False, tail=True, top=None, fringe=None, locks=None, tailmap=None,
               extra_hair=None, hair_on=True, eye_n=None, eye_f=None,
               skin='LSst', shadow=True, outline=True, tilt=0.0, gloss=None):
    """머리 하나를 Spr 로 굽는다 (플레이어·NPC 6인 공용).
    좌표는 라운드 17 머리 로컬(플레이어 hx=18, hy=13 에 붙는 그대로).
    tilt: 정수리 가로 시어 px (목 기준점 CHIN_CX/CHIN_Y 회전) — 머리·목 일체감용."""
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
        if not row:
            continue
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
    #   세로 셀: 두개골 곡면을 따라 왼쪽 위가 밝고 오른쪽·아래로 갈수록 어둡다.
    for (x, y) in h0:
        c = 'H'
        if x in top:
            dt = y - top[x]
            # 정수리 왼쪽 크라운의 부드러운 밝은 면 (둥근 곡면을 따라 위 1~2행만)
            if dt <= 1 and 8 <= x <= 19:
                c = 'h'
            elif dt == 2 and 8 <= x <= 15:
                c = 'h'
        # 뒤통수(왼쪽 끝) 그늘 — 목선으로 내려갈수록 짙다
        if x <= 6:
            c = 'd'
        elif x == 7 and y >= 13:
            c = 'd'
        elif x == 8 and y >= 17:
            c = 'd'
        elif x == 9 and y >= 18:
            c = 'd'
        # 먼 쪽(오른쪽) 관자놀이·옆머리 그늘
        if x >= 27 and y >= 11:
            c = 'd'
        elif x >= 26 and y >= 15:
            c = 'd'
        # 앞머리 끝단 그늘 (머리선·락 끝)
        bot = fringe.get(x)
        if bot is not None:
            for lk in locks:
                for lx, ly in lk:
                    if lx == x:
                        bot = max(bot, ly)
            if bot is not None and y == bot and x >= 10:
                c = 'd'
        if x in tailmap and y == tailmap[x][1]:
            c = 'd'
        s.set(x, y, c)
    # 가르마 — 왼쪽 정수리에서 관자놀이로 가는 어두운 결
    for (x, y) in [(11, 4), (10, 5), (10, 6), (9, 7), (9, 8), (8, 9), (8, 10)]:
        if (x, y) in h0 and s.get(x, y) in 'Hh':
            s.set(x, y, 'd')
    # 흘러내리는 결을 따라가는 짧은 광택 (정수리 왼쪽 위 — J 밴드 + G 심지 3px)
    gl = gloss if gloss is not None else [(12, 3, 'J'), (13, 3, 'J'), (14, 3, 'G'), (15, 3, 'G'), (16, 3, 'G'),
                                          (13, 4, 'J'), (14, 4, 'J'), (15, 4, 'J'), (16, 4, 'h'), (17, 3, 'J'), (18, 3, 'h'),
                                          (11, 4, 'J'), (12, 4, 'h')]
    for (x, y, c) in gl:
        if (x, y) in h0:
            s.set(x, y, c)
    # 락 안쪽 결 (락이 갈라지는 경계에 어두운 한 줄)
    for (x, y) in [(12, 11), (13, 11), (14, 11), (15, 12), (16, 14), (17, 15), (18, 15), (19, 14),
                   (24, 14), (25, 16), (26, 17), (11, 13), (10, 14), (20, 12), (21, 12)]:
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
                if q in s.px or q[1] > 26 or q[1] < 0:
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

    if tilt:
        s = tilt_sprite(s, tilt)
    return s


def build(expr='normal', tilt=0.0):
    return build_head(expr=expr, tilt=tilt)


if __name__ == '__main__':
    import os
    s = build()
    img = s.to_image(PAL, 12, grid=False)
    img.convert('RGB').save(os.path.join(os.path.dirname(__file__), '_head_v22.png'))
