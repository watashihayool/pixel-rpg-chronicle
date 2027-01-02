# -*- coding: utf-8 -*-
"""라운드 21 플레이어 리그(손그림 파츠 조립) — 프레임 레이어 생성.

라운드 21 전면 재설계:
  · 몸통: 둥글게 기울어진 3/4 어깨선 · 넓은 암홀 민소매 흰 티(목둘레 스쿱) · 허리·밑단 주름.
  · 반바지: 밝은 하늘빛/흰 가로 줄무늬 + 허리 끈 + 밑단 커프스.
  · 신발: 갈색 운동화 — 발등 끈 하이라이트, 밑창(짙은 줄), 둥근 앞코.
  · 팔: 어깨 캡 → 팔꿈치 → 손목 캡슐 + 손; 다리: 허벅지→무릎→종아리→발목.
  · 보호구 4종(안전모·조끼·청바지·운동화)은 새 몸통·머리 실루엣에 맞춰 다시 굽는다.

프레임 좌표: 68×64, 기준점 (AX=34, GY=61) = 발밑 마지막 행. 오른쪽(+x)이 바라보는 방향.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from r17lib import Spr
from player_pal import PAL
import player_head as PH
import player_club as CLUB

W, H = 68, 64
AX, GY = 34, 61
FOOTY = 57
FRAME_W, FRAME_H, FRAME_AX, FRAME_AY = 88, 80, 42, 73
SHIFT_X, SHIFT_Y = 8, 12

# 몸통 — 20칸 × 15행 (흰 반소매 티 · 둥근 어깨선 · 크루넥 목둘레 구멍)
#   라운드 22: 목둘레(9~13열)를 실제 구멍으로 비워 두고, 목 기둥(draw_neck)을 그 뒤에 세워
#   턱 → 목 → 넥라인(@ 테두리) → 셔츠가 한 줄로 이어진다. 목둘레 테두리는 셀아웃 톤 '@'.
TORSO = """
....oTTT@.....@TTTo.
...oTTTT@.....@TTTo.
..oTTTTT@.....@TTTo.
..oTTTTT@.....@TTTTo
.oTTTTTTT@...@TTTTTo
oTTTTTTTTT@@@TTTTTTo
oTTTTTTTTTTTTTTTTTTo
oTTTTTTTTTTTTTTTTTTo
oTTTTTTTTTTTTTTTTTTo
oTTTTTTTTTTTTTTTTTTo
oTTTTTTTTTTTTTTTTTTo
oTTTTTTTTTTTTTTTTTTo
.oTTTTTTTTTTTTTTTTo.
..oTTTTTTTTTTTTTTo..
...oTTTTTTTTTTTTo...
"""

# 반바지 — 밝은 하늘빛 바탕 + 흰 가로 줄 2개 + 밑단 커프스 (17칸 × 8행)
SHORTS_ROWS = 8
SHORTS_W = {0: (1, 15), 1: (0, 15), 2: (0, 16), 3: (0, 16), 4: (0, 16), 5: (1, 16), 6: (1, 16), 7: (1, 15)}


def make_shorts():
    s = Spr()
    for y, (a, b) in SHORTS_W.items():
        for x in range(a, b + 1):
            c = 'A'
            if y == 0:
                c = 'a'                       # 허리 밴드
            elif y in (2, 5):
                c = 'P'                       # 흰 가로 줄 2개
            elif y == 7:
                c = 'a'                       # 밑단 커프스
            if x >= b - 1:
                c = 'a' if c == 'A' else ('p' if c == 'P' else 'a')
            s.set(x, y, c)
    # 허리 끈 매듭
    for (x, y, c) in [(8, 0, 'P'), (9, 0, 'P'), (8, 1, 'P'), (9, 1, 'a')]:
        s.set(x, y, c)
    # 두 다리 갈라짐 — 아래 두 줄 가운데 비우기
    for y in (6, 7):
        for x in (8, 9):
            s.set(x, y, None)
    # 옆선 포켓 곡선
    for (x, y, c) in [(12, 2, 'p'), (13, 3, 'a'), (13, 4, 'a'), (12, 5, 'p')]:
        s.set(x, y, c)
    # 오른쪽 바깥선 — 셀렉티브 아웃라인('o' → '#')
    for y, (a, b) in SHORTS_W.items():
        s.set(b + 1, y, 'o')
    return s


def y_stripe(s, y, x):
    return s.get(x, y) != '.'


# 갈색 운동화 — 11×6 (끈 하이라이트 · 밑창 · 둥근 앞코)
BOOT = """
..oKKKKKo..
.oKkkkKKKo.
oKkkkKkKKxo
oKKKKKKKxxo
okXXXXXXXxo
.ooooooooo.
"""

# 흰/빨강 운동화 (보호구) — 같은 11×6 격자
SNEAKER = """
..oFFFFFo..
.oFfffFFFo.
oFfffFfFF9o
oFFFFFFF88o
oFggggggggo
.ooooooooo.
"""


def make_helmet():
    """안전모 — 라운드 22 두개골 돔(중심 17.0,13.6 · 반지름 11.4)에 맞춘 둥근 셸 + 앞챙 + 정수리 리브.
    머리와 같은 턱 기준점(CHIN_CX, CHIN_Y)으로 tilt 시어를 적용받아 머리를 따라 함께 기운다."""
    s = Spr()
    cx, cy, rx, ry = 17.0, 12.2, 12.5, 11.6
    for y in range(0, 10):
        for x in range(2, 32):
            r2 = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            if r2 > 1.0:
                continue
            rd = math.sqrt(r2)
            c = 'Y'
            if rd < 0.42:
                c = 'y'                       # 정수리 밝은 크라운
            elif rd < 0.52:
                c = 'Z'                       # 패널 홈
            if x > cx + 4.6 and rd >= 0.42:
                c = 'Z'
            if x > cx + 8.8:
                c = 'z'
            if y >= 7 and x > cx - 1 and c in 'Yy':
                c = 'Z'                       # 셸 아랫단 그늘
            # 왼쪽 위 부드러운 광택
            if 2 <= y <= 5 and x <= cx - 1 and 0.60 <= rd < 0.92:
                if ((x - (cx - 5.8)) ** 2 / 34.0 + (y - 2.8) ** 2 / 6.0) <= 1.0:
                    c = 'y'
            # 정수리 앞쪽 리브(세로 홈) — 곡면을 따라 아래로 갈수록 오른쪽으로
            if abs(x - (cx + 1.0 + (y - 3) * 0.18)) <= 0.6 and y <= 7:
                c = 'Z'
            s.set(x, y, c)
    # 앞챙 — 셸 아래로 앞(오른쪽)으로 길게 나온 띠
    for x in range(4, 29):
        s.set(x, 9, 'Y' if x < 19 else 'Z')
    for x in range(5, 28):
        s.set(x, 10, 'Z' if x < 17 else 'z')
    for x in range(20, 30):
        s.set(x, 11, 'z')
    s.outline('O')
    return s


def torso_dx(wx):
    """몸통(TORSO bbox 0..19 · 중심 9.5)을 place_center 로 놓을 때의 가로 이동량."""
    return int(round(wx - 9.5))


def head_frame(p):
    """라운드 22 척추(spine) → 목·머리 기준점 (모든 프레임 공통 계약).

    척추: 골반/허리 (wx, wy) → 몸통 시어(lean) → 어깨 중심 (wx+lean, ty) → 목 밑동(넥라인)
          → 목 중심 (neck_x, chin_y) → 턱(CHIN_CX, CHIN_Y) → 정수리(tilt 만큼 기울어짐)
    · ty        몸통 첫 행 (= wy-11+torso_dy)
    · shoulder_x 어깨 중심 x = wx + lean (몸통 시어의 꼭대기)
    · neck_x    목 기둥 중심 x = 어깨 중심 + 1.4(3/4 시점 목이 살짝 앞) + head_fwd
    · chin_y    턱 아래 피부 마지막 행 = ty + head_dip (기본 ty — 목이 3행 드러난다)
    · hx, hy    머리 스프라이트 붙임 좌표 (턱이 neck_x/chin_y 에 정확히 닿는다)
    · tilt      정수리 가로 시어 px (+면 오른쪽=앞쪽으로 기움)
    """
    ty = p['wy'] - 11 + p['torso_dy']
    shoulder_x = p['wx'] + p['lean']
    neck_x = 11 + torso_dx(p['wx']) + p['lean'] + 0.4 + p.get('head_fwd', 0.0)
    chin_y = ty + p.get('head_dip', 0)
    hx = int(round(neck_x - PH.CHIN_CX))
    hy = chin_y - 25
    return dict(ty=ty, shoulder_x=shoulder_x, neck_x=neck_x, chin_y=chin_y, hx=hx, hy=hy,
                tilt=p.get('tilt', 0.0), collar_y=ty + 4)


def neck_center_col(p, hf, y):
    """행 y 에서의 목 기둥 중심 열 — 몸통 넥라인 구멍(같은 시어)에서 턱으로 이어진다."""
    ty = hf['ty']
    if y >= ty:
        t = max(0.0, min(1.0, (ty + 14 - y) / 14.0))
        return 11 + torso_dx(p['wx']) + int(round(p['lean'] * t))
    return int(round(hf['neck_x']))


def _neck_cell(dx, d):
    """목 기둥 한 칸 색 — 턱 아래 그늘(d=2) → 그늘진 목살 → 오른쪽·아래 그늘.
    얼굴의 밝은 살색(L)보다 한 톤 낮은 S/s/t 만 써서 턱과 목이 구분되게 한다."""
    if d <= 1:
        return 's'
    if d == 2:
        return 's' if dx <= 0 else 't'          # 턱 밑 그림자
    if d == 3:
        return 'S' if dx <= -1 else ('s' if dx <= 1 else 't')
    return {-2: 'S', -1: 'S', 0: 'S', 1: 's', 2: 't'}[dx]


def draw_neck(p, hf):
    """목 기둥(5칸 × 3~5행) — 턱 아래 그늘 → 밝은 목 → 넥라인. 몸통보다 먼저 그려
    셔츠 넥라인(@)이 목 밑동을 덮게 한다. 몸통 넥라인 구멍과 같은 시어를 따라간다."""
    s = Spr()
    ty, chin_y = hf['ty'], hf['chin_y']
    top = min(chin_y - 2, ty - 2)
    for y in range(top, ty + 6):
        cx = neck_center_col(p, hf, y)
        for dx in range(-2, 3):
            s.set(cx + dx, y, _neck_cell(dx, y - chin_y))
    return s


def neck_straight(cx, top_y, bot_y, chin_y):
    """NPC 용 곧은 목 기둥 — 플레이어와 같은 색 계약(_neck_cell)."""
    s = Spr()
    for y in range(top_y, bot_y + 1):
        for dx in range(-2, 3):
            s.set(cx + dx, y, _neck_cell(dx, y - chin_y))
    return s


def pose(**kw):
    p = dict(
        wx=AX, wy=47, lean=0, torso_dy=0, wy_stretch=0,
        head_fwd=0.0, head_dip=0, tilt=0.0, expr='normal',
        aF=dict(sh=None, el=(42, 44), hand=(43, 48), hw=3.4, hr=2.3),
        aB=dict(sh=None, el=(26, 44), hand=(26, 48), hw=3.4, hr=2.3),
        lF=dict(hip=(30, 52), foot=(30, FOOTY), knee=None, w=4.6),
        lB=dict(hip=(38, 52), foot=(38, FOOTY), knee=None, w=4.6),
        arm_layer='front',
        back_arm_hidden=False,
        w=True, w_ang=-1.0, w_len=27, w_glow=False, w_behind=False, w_dx=0, w_dy=0,
        leg_hip_y=None,
    )
    p.update(kw)
    hf = head_frame(p)
    p['hx'], p['hy'] = hf['hx'], hf['hy']
    p['neck_x'] = hf['neck_x']
    p['chin_y'] = hf['chin_y']
    return p


def torso_rows_shift(spr, lean):
    """행별로 기울기(lean) 시어 — 아래 0 → 위 lean. 행마다 정수 픽셀만큼만 밀어 구멍·겹침을 만들지 않는다."""
    if lean == 0:
        return spr
    bb = spr.bbox()
    out = Spr()
    for (x, y), c in spr.px.items():
        t = (bb[3] - y) / max(1.0, (bb[3] - bb[1]))
        out.set(x + int(round(lean * t)), y, c)
    return out


def _limb_spr(pts, w, main, hi, shade, out, hand=None, hand_r=2.6):
    s = Spr()
    r = w / 2.0
    for i in range(len(pts) - 1):
        (x0, y0), (x1, y1) = pts[i], pts[i + 1]
        n = int(max(1, math.ceil(math.hypot(x1 - x0, y1 - y0) * 2)))
        for k in range(n + 1):
            t = k / n
            cx, cy = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            for yy in range(int(cy - r) - 1, int(cy + r) + 2):
                for xx in range(int(cx - r) - 1, int(cx + r) + 2):
                    if (xx - cx) ** 2 + (yy - cy) ** 2 <= r * r:
                        s.set(xx, yy, main)
    if hand:
        cx, cy = hand
        for yy in range(int(cy - hand_r) - 1, int(cy + hand_r) + 2):
            for xx in range(int(cx - hand_r) - 1, int(cx + hand_r) + 2):
                if (xx - cx) ** 2 + (yy - cy) ** 2 <= hand_r * hand_r:
                    s.set(xx, yy, main)
    for (x, y) in list(s.px.keys()):
        if s.get(x, y + 1) == '.' or s.get(x + 1, y) == '.':
            s.set(x, y, shade)
        elif s.get(x, y - 1) == '.' or s.get(x - 1, y) == '.':
            s.set(x, y, hi)
    add = {}
    for (x, y) in list(s.px.keys()):
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (x + dx, y + dy)
            if q not in s.px:
                add[q] = out
    for k, v in add.items():
        s.set(k[0], k[1], v)
    return s


def shade_torso(spr):
    """흰 티 원통 음영 — 가운데 밝게(T), 오른쪽 가장자리·밑단으로 갈수록 '7' → 'u' (+ 접힘선 'u')."""
    bb = spr.bbox()
    for y in range(bb[1], bb[3] + 1):
        row = [x for x in range(bb[0], bb[2] + 1) if spr.get(x, y) != '.']
        if not row:
            continue
        dyb = bb[3] - y
        x1 = row[-1]
        for x in row:
            if spr.get(x, y) != 'T':
                continue
            if dyb == 0:
                c = 'u'
            elif dyb == 1:
                c = '7'
            elif x >= x1:
                c = 'u'
            elif x >= x1 - 3:
                c = '7'
            else:
                c = 'T'
            spr.set(x, y, c)
    return spr


def place_center(spr, cx, top):
    bb = spr.bbox()
    dx = int(round(cx - (bb[0] + bb[2]) / 2.0))
    return spr.shift(dx, top - bb[1])


def make_vest():
    """안전 조끼 — 흰 티 몸통과 같은 실루엣(넥라인 구멍 그대로)에 오렌지 + 반사띠(가로 2줄 + 세로 2줄) + 지퍼."""
    t = shade_torso(Spr.from_ascii(TORSO))
    rim = {pos for pos, c in t.px.items() if c == '@'}
    v = t.recolor({'T': 'V', '7': 'v', 'u': 'N', 'U': 'n', '@': 'n'})
    bb = v.bbox()
    cx = (bb[0] + bb[2]) // 2
    for y in range(bb[1], bb[3] + 1):
        for x in range(bb[0], bb[2] + 1):
            if (x, y) in rim:
                continue
            c = v.get(x, y)
            if c not in ('V', 'N', 'n', 'v'):
                continue
            if y in (bb[1] + 6, bb[1] + 7):
                v.set(x, y, 'R' if c in ('V', 'v') else 'e')      # 가로 반사띠
            if x in (cx - 4, cx + 3) and bb[1] + 2 <= y <= bb[3] - 1:
                v.set(x, y, 'R' if c in ('V', 'v') else 'e')      # 세로 반사띠 2줄
            if x == cx - 1 and y >= bb[1] + 2:
                v.set(x, y, 'n' if c in ('V', 'v', 'N') else c)   # 지퍼 한 줄
    return v


def draw_leg(p, key, body='skin', back=False):
    l = p[key]
    hip = l['hip']; foot = l['foot']; knee = l.get('knee')
    pts = [hip, knee, (foot[0], foot[1] - 1)] if knee else [hip, (foot[0], foot[1] - 1)]
    if body == 'jeans':
        main, hi, sh = 'C', 'c', 'Q'
    elif back:
        main, hi, sh = 'S', 's', 's'
    else:
        main, hi, sh = 'S', 'L', 's'
    return _limb_spr(pts, l.get('w', 4.6), main, hi, sh, 'o')


def draw_arm(p, key, front=True):
    """팔 — 흰 티 반소매(어깨 쪽 5px) + 드러난 팔 + 둥근 손."""
    a = p[key]
    sh = a.get('sh')
    if sh is None:
        ty = p['wy'] - 11 + p['torso_dy']
        sh = (p['wx'] + 6 + p['lean'], ty + 4) if key == 'aF' else (p['wx'] - 6 + p['lean'], ty + 4)
    el = a['el']; hand = a['hand']
    limb = _limb_spr([sh, el, hand], a.get('hw', 3.4), 'S', 'L', 's', 'o', hand=hand, hand_r=a.get('hr', 2.3))
    sx, sy = float(sh[0]), float(sh[1])
    sr = 5.4
    for (x, y), c in list(limb.px.items()):
        if c not in 'SLs':
            continue
        d = math.hypot(x - sx, y - sy)
        if d <= sr:
            # 소매 — 밝은 흰 천(T) + 오른쪽·밑단 그늘(7/u)
            if d > sr - 1.25:
                nc = 'u'
            elif x >= sx + 1.2:
                nc = '7'
            else:
                nc = 'T'
            limb.set(x, y, nc)
    return limb


def boot_at(foot, spr_text=BOOT):
    return Spr.from_ascii(spr_text).shift(int(foot[0]) - 5, int(foot[1]) - 1)


CLOTH_SHIRT = set('T7uUF')
CLOTH_SHORTS = set('AaPp')
OUTLINES = set('oO')


def selout(spr):
    """셀렉티브(컬러드) 아웃라인 — 'o' 외곽선을 안쪽 옷 색에 맞춘 한 톤 어두운 옷빛으로.
    흰 러닝셔츠 → 따뜻한 회갈색 '@' · 반바지/청바지 → 짙은 데님 '#' · 살갗·가죽은 'o' 그대로."""
    out = {}
    for (x, y), c in spr.px.items():
        if c != 'o':
            continue
        nb = [spr.px.get((x + dx, y + dy)) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))]
        nb = [v for v in nb if v and v not in OUTLINES]
        if not nb:
            continue
        if any(v in 'LSsltbBKkHhdDJG' for v in nb):
            continue
        if any(v in CLOTH_SHIRT for v in nb):
            out[(x, y)] = '@'
        elif any(v in CLOTH_SHORTS for v in nb):
            out[(x, y)] = '#'
    for k, v in out.items():
        spr.px[k] = v
    return spr


def build_layers(p, weapon=True):
    """프레임 하나의 레이어 묶음 반환 — 척추 → 목 → 몸통(넥라인) → 머리(기울기) → 앞팔 순으로
    한 덩어리가 되게 조립한다."""
    L = {}
    base = Spr()
    hf = head_frame(p)
    ty = hf['ty']
    tilt = hf['tilt']
    # 다리 + 신발 (뒤 → 앞)
    base.paste(draw_leg(p, 'lB', back=True))
    base.paste(boot_at(p['lB']['foot']))
    base.paste(draw_leg(p, 'lF'))
    base.paste(boot_at(p['lF']['foot']))
    # 반바지 — 줄무늬 + 밑단 커프스
    shorts = place_center(make_shorts(), p['wx'], p['wy'])
    base.paste(shorts)
    # 목 기둥 — 몸통보다 먼저 그려 셔츠 넥라인이 목 밑동을 덮는다
    base.paste(draw_neck(p, hf))
    # 몸통 (크루넥 구멍 + 시어)
    torso = place_center(shade_torso(Spr.from_ascii(TORSO)), p['wx'], ty)
    base.paste(torso_rows_shift(torso, p['lean']))
    # 왼팔(가까운 쪽 팔) — 몸통 위 · 머리 뒤
    armB = draw_arm(p, 'aB', front=False)
    base.paste(armB)
    # 머리 — 턱을 목 위에 정확히 얹고, 척추 기울기(tilt)만큼 정수리를 기울인다
    head = PH.build(p['expr'], tilt=tilt)
    base.paste(head, hf['hx'], hf['hy'])
    # 앞팔
    armF = draw_arm(p, 'aF', front=True)
    if p['arm_layer'] == 'front':
        base.paste(armF)
    L['base'] = selout(base)
    L['_armF'] = armF
    L['_head'] = head
    L['_ty'] = ty
    # ---- 보호구 오버레이 ----
    hel = PH.tilt_sprite(make_helmet(), tilt, pivot=(PH.CHIN_CX, PH.CHIN_Y))
    L['ahead'] = hel.shift(hf['hx'], hf['hy'])
    vest = place_center(make_vest(), p['wx'], ty)
    L['abody'] = torso_rows_shift(vest, p['lean'])
    legs = Spr()
    legs.paste(draw_leg(p, 'lB', body='jeans'))
    legs.paste(draw_leg(p, 'lF', body='jeans'))
    jshorts = make_shorts().recolor({'A': 'C', 'a': 'Q', 'P': 'c', 'p': 'Q'})
    legs.paste(place_center(jshorts, p['wx'], p['wy']))
    L['alegs'] = selout(legs)
    feet = Spr()
    feet.paste(boot_at(p['lB']['foot'], SNEAKER))
    feet.paste(boot_at(p['lF']['foot'], SNEAKER))
    L['afeet'] = feet
    # ---- 무기 ----
    if p['w'] and weapon:
        hand = p['aF']['hand']
        hx, hy = hand[0] + p['w_dx'], hand[1] + p['w_dy']
        wk = CLUB.club(p['w_len'], p['w_ang'], hx, hy, glow=p['w_glow'])
        L['_hand'] = (hx, hy)
        if p['w_behind']:
            L['wback'] = wk
        else:
            L['wfront'] = wk
            grip = Spr()
            r = p['aF'].get('hr', 2.3) + 1.2
            for (x, y), c in base.px.items():
                if (x - hand[0]) ** 2 + (y - hand[1]) ** 2 <= r * r and c in 'SLst':
                    grip.set(x, y, c)
            L['grip'] = grip
    for k in list(L.keys()):
        v = L[k]
        if isinstance(v, Spr):
            L[k] = v.shift(SHIFT_X, SHIFT_Y)
        elif k == '_hand':
            L[k] = (v[0] + SHIFT_X, v[1] + SHIFT_Y)
    return L


def compose_view(L, armor=None, weapon=True):
    armor = armor or {}
    out = Spr()
    order = ['wback', 'base', 'ahead', 'abody', 'alegs', 'afeet', 'wfront', 'grip']
    for k in order:
        if k not in L:
            continue
        if k == 'wback' and not weapon: continue
        if k == 'wfront' and not weapon: continue
        if k == 'grip' and not weapon: continue
        if k == 'ahead' and not armor.get('head'): continue
        if k == 'abody' and not armor.get('body'): continue
        if k == 'alegs' and not armor.get('legs'): continue
        if k == 'afeet' and not armor.get('feet'): continue
        out.paste(L[k])
    return out
