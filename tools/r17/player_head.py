# -*- coding: utf-8 -*-
"""라운드 23 플레이어·NPC 공용 머리 — '매끄러운 두상·머리카락' 재작성.

라운드 22 의 3/4 SD 얼굴·작은 세로 타원 눈·목/턱 기준점 계약(CHIN_CX/CHIN_Y)은 그대로 두고,
  · 기울기 시어(tilt_sprite)를 전면 폐기했다. 라운드 22 는 행마다 정수 px 을 밀어(시어) 머리를
    기울였는데, 그 때문에 걷기·평타·스킬·피격 프레임에서 두상·머리카락·안전모가 계단처럼
    찌그러지고 거칠게 깨졌다. 이제 29프레임 전부 tilt=0 — 머리는 어떤 동작에서도 픽셀 하나
    왜곡되지 않고 같은 매끄러운 원형 곡선을 그대로 쓴다.
  · 두개골 돔(TOP)을 원호 표로 다시 잡았다 — 정수리 y=2 · x=6..28 (23열) · 이웃 열 차이 ≤2px 의
    정석 원형 커브. 정수리 삐침(AHOGE_P)은 폐기(빈 집합).
  · 머리선(FRINGE_P)을 열별 '한 줄기' 표로 다시 짰다 — 왼쪽 뒤통수 → 관자놀이 → 이마 앞머리 →
    오른쪽 옆머리까지 이웃 열 차이가 완만한 둥근 곡선. 앞머리는 눈썹(y13) 위에서 11~14행을
    오르내리는 부드러운 둥근 락 하나(가운데)와 양 관자놀이 옆머리로 정리하고, 1px 톱니·뾰족한
    끝·들쭉날쭉한 락(LOCKS_P)은 없앴다.
  · 색은 어스 브라운 3톤(H 기본 · h 밝음 · d 그늘) + 작은 하이라이트(J)와 3px 광택(G)만 남긴
    차분한 셀 셰이딩. 머리선 끝단과 뒤통수·먼 쪽(오른쪽) 옆머리에만 그늘을 준다.
  · 플레이어(player)와 NPC 6인(build_head)이 같은 돔·머리선·셰이딩 생성기를 공유한다.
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

# 턱·목 기준점 (머리 로컬) — 목 기둥이 닿는 자리 (라운드 22 계약)
CHIN_CX, CHIN_Y = 17.4, 24.6

# 정수리 실루엣 — 원호 표(중심 17.0,14.0 · 반지름 12.0)에서 딴 매끄러운 돔.
#   x=6..28 (23열) · 정수리 y=2 · 이웃 열 차이 최대 2px (원호를 따라 1~2px 씩만 오르내린다).
TOP = {6: 9, 7: 8, 8: 7, 9: 6, 10: 5, 11: 4, 12: 4, 13: 3, 14: 2, 15: 2, 16: 2, 17: 2, 18: 2,
       19: 2, 20: 2, 21: 3, 22: 4, 23: 4, 24: 5, 25: 6, 26: 7, 27: 8, 28: 9}

# 머리선(열별 머리카락이 덮는 마지막 행) — 왼쪽 뒤통수에서 목선까지, 이마 앞머리, 오른쪽 옆머리.
#   이웃 열 차이가 완만한 둥근 곡선: 왼쪽 관자놀이(15행) → 이마(11~12행) → 가운데 앞머리 락(13~14행)
#   → 오른쪽 이마(11~12행) → 오른쪽 옆머리(둥근 끝 14~17행). 눈썹(y13)은 이마 구간에서 드러난다.
FRINGE_P = {6: 13, 7: 16, 8: 19, 9: 20, 10: 15, 11: 12,
            12: 11, 13: 10, 14: 10, 15: 10, 16: 11, 17: 12, 18: 12, 19: 11, 20: 10, 21: 10,
            22: 10, 23: 11, 24: 12, 25: 14, 26: 16, 27: 16, 28: 13}

# 라운드 23: 들쭉날쭉한 1px 락(삐침)은 폐기 — 생성기 호환용 빈 표.
LOCKS_P = []
TAIL = {}
AHOGE_P = set()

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
    if (cx, cy, rx, ry) == (CX, CY, RX, RY):
        # 턱 곡선 다듬기 — 타원 끝줄의 급한 꺾임(9칸 → 4칸)을 매끄러운 U자(10칸 → 6칸)로
        for y, (a, b) in {24: (13, 22), 25: (15, 20)}.items():
            for x in range(0, 32):
                f.discard((x, y))
            for x in range(a, b + 1):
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
               skin='LSst', shadow=True, outline=True, gloss=None):
    """머리 하나를 Spr 로 굽는다 (플레이어·NPC 6인 공용).
    좌표는 라운드 17 머리 로컬(플레이어 hx=18, hy=13 에 붙는 그대로).
    라운드 23부터 기울기 시어(tilt) 파라미터가 없다 — 머리는 항상 무왜곡 원형 그대로다.
    """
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
    face = face_mask(fcx, fcy, fx, fy) - h0

    # 열별 머리카락 끝 행 (락·목선 포함)
    bot_x = {}
    for (x, y) in h0:
        if x not in bot_x or y > bot_x[x]:
            bot_x[x] = y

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
    #   어스 브라운 3톤 셀 셰이딩: H 기본 · h 밝음(왼쪽 위 크라운) · d 그늘(뒤통수·먼 쪽 옆머리·끝단)
    for (x, y) in h0:
        c = 'H'
        if x in top:
            dt = y - top[x]
            # 왼쪽 위 크라운의 부드러운 하이라이트 띠 (원호를 따라 1~2행)
            if dt == 1 and 12 <= x <= 17:
                c = 'h'
            elif dt == 2 and 13 <= x <= 16:
                c = 'h'
        # 뒤통수(왼쪽 끝)에서 목선으로 내려가는 머리 — 외곽을 따라 얇은 그늘
        if x <= 6:
            c = 'd'
        elif x == 7 and y >= 12:
            c = 'd'
        elif x == 8 and y >= 17:
            c = 'd'
        elif x == 9 and y >= 19:
            c = 'd'
        # 먼 쪽(오른쪽) 옆머리 그늘
        if x >= 28:
            c = 'd'
        elif x == 27 and y >= 10:
            c = 'd'
        elif x == 26 and y >= 12:
            c = 'd'
        elif x == 25 and y >= 15:
            c = 'd'
        # 머리선·락 끝단 한 줄 그늘 (앞머리 끝을 매끄럽게 마감)
        if bot_x.get(x) == y and x >= 10:
            c = 'd'
        s.set(x, y, c)

    # 흘러내리는 결을 따라가는 짧은 광택 (왼쪽 위 — J 밴드 + G 심지 3px)
    gl = gloss if gloss is not None else [(15, 3, 'G'), (16, 3, 'G'), (17, 3, 'G'),
                                          (14, 3, 'J'), (18, 3, 'J'),
                                          (14, 4, 'J'), (15, 4, 'J'), (16, 4, 'J'), (17, 4, 'h')]
    for (x, y, c) in gl:
        if (x, y) in h0 and s.get(x, y) in 'HhJ':
            s.set(x, y, c)
    # 가르마 — 왼쪽 크라운에서 관자놀이로 흐르는 부드러운 어두운 결 한 줄
    for (x, y) in [(12, 5), (11, 6), (11, 7), (10, 8), (10, 9), (10, 10), (9, 11)]:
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

    return s


def build(expr='normal'):
    return build_head(expr=expr)


if __name__ == '__main__':
    import os
    s = build()
    img = s.to_image(PAL, 12, grid=False)
    img.convert('RGB').save(os.path.join(os.path.dirname(__file__), '_head_v23.png'))
