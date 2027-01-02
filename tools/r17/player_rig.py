# -*- coding: utf-8 -*-
"""라운드 17 플레이어 리그(손그림 파츠 조립) — 프레임 레이어 생성.
프레임 좌표: 68×64, 기준점 (AX=34, GY=61) = 발밑 마지막 행. 오른쪽(+x)이 바라보는 방향.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from r17lib import Spr
from player_pal import PAL
import player_head as PH
import player_club as CLUB

W, H = 68, 64          # 포즈 작도 좌표계 (아래 SHIFT 로 최종 프레임에 얹는다)
AX, GY = 34, 61
FOOTY = 57          # 지면에 선 발 높이(ankle) — 단화 아래 끝이 GY 가 된다
# 최종 프레임(클리핑 없이 무기 궤적 전체를 담는 캔버스): 작도 좌표 + (SHIFT_X, SHIFT_Y)
FRAME_W, FRAME_H, FRAME_AX, FRAME_AY = 88, 80, 42, 73
SHIFT_X, SHIFT_Y = 8, 12

TORSO = """
.........oSSSo.....
........oSSSSSo....
......oSSTTSSSTTo..
....oSSTTTSSSTTTSo.
....oTTTTTTTTTTTTo.
....oTTTTTTTTTTTTo.
...oTTTTTTTTTTTTTTo
...oTTTTTTTTTTTTTTo
...oTTTTTTTTTTTTTTo
...oTTTTTTTTTTTTTTo
...oTTTTTTTTTTTTTTo
...oTTTTTTTTTTTTTTo
...oTTTTTTTTTTTTTTo
....oTTTTTTTTTTTTo.
....oTTTTTTTTTTTTo.
"""

SHORTS = """
..oAAAAAAAAAAAAAo..
.oAAAAAAAAAAAAAAao.
.oAAAAAAAAAAAAAAao.
.oAAAAAAAAAAAAAAao.
.oAAAAAAAAAAAAAAao.
..oAAAAAoAAAAAAAo..
"""

BOOT = """
..oKKKKo..
.oKkkkKKo.
oKkkKKKxKo
oKKKKKKxxo
oXXXXXXXXo
.oooooooo.
"""

# 보호구 — 운동화(같은 10×6 격자)
SNEAKER = """
..oFFFFo..
.oFfffFFo.
oFffFFF9Fo
oFFFFFF88o
oggggggggo
.oooooooo.
"""

# 안전모 — 머리 로컬 좌표계(y=0 이 머리카락 꼭대기). make_helmet() 이 플레이어 돔에 맞춰 굽는다.
def make_helmet():
    """안전모: 머리 돔(15.4, 12.0, 13.5, 11.2)에 꼭 맞춘 둥근 셸 + 챙.
    r17 HELMET 은 머리 중심과 2px 어긋나 좌우로 삐져나왔는데, 돔 중심·반지름에 맞춰 다시 그린다."""
    s = Spr()
    cx, cy, rx, ry = 15.4, 12.3, 13.75, 12.0
    for y in range(0, 11):
        for x in range(0, 31):
            r2 = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            if r2 > 1.0:
                continue
            rd = math.sqrt(r2)
            c = 'Y'
            if rd < 0.56:
                c = 'y'                      # 왕관(정수리) 밝은 면
            elif rd < 0.66:
                c = 'Z'                      # 패널 홈(골) — 안전모 갈비
            if x > cx + 5.0 and rd >= 0.56:
                c = 'Z'
            if x > cx + 9.5:
                c = 'z'
            # 왼쪽 위 광택 — 정수리 왼쪽의 부드러운 아치
            if 2 <= y <= 5 and x <= cx - 1 and 0.66 <= rd < 0.90:
                if ((x - (cx - 5.2)) ** 2 / 34.0 + (y - 2.4) ** 2 / 6.0) <= 1.0:
                    c = 'y'
            s.set(x, y, c)
    # 챙 — 셸 아래로 살짝 넓게 나온 띠 (y=10·11)
    for x in range(1, 30):
        s.set(x, 10, 'Y' if x < cx + 6 else 'Z')
    for x in range(2, 29):
        s.set(x, 11, 'Z' if x < cx - 6 else 'z')
    s.outline('O')
    return s


# ---------------------------------------------------------------- 기본값
def pose(**kw):
    p = dict(
        wx=AX, wy=47, lean=0, torso_dy=0, wy_stretch=0,
        hx=18, hy=13, expr='normal',
        aF=dict(sh=None, el=(42, 44), hand=(43, 48), hw=3.6, hr=2.4),
        aB=dict(sh=None, el=(26, 44), hand=(26, 48), hw=3.6, hr=2.4),
        lF=dict(hip=(30, 52), foot=(30, FOOTY), knee=None, w=5.0),
        lB=dict(hip=(38, 52), foot=(38, FOOTY), knee=None, w=5.0),
        arm_layer='front',    # 근접 팔(앞팔)을 머리 앞에 그릴지
        back_arm_hidden=False,
        w=True, w_ang=-1.0, w_len=27, w_glow=False, w_behind=False, w_dx=0, w_dy=0,
        leg_hip_y=None,
    )
    p.update(kw)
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
    """란닝구 원통 음영 — 가운데는 밝게(T), 오른쪽 가장자리와 밑단으로 갈수록 '7' → 'u' 로 부드럽게 (점박이 없이 면으로)."""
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
    """조끼 — 란닝구 몸통과 같은 실루엣에 오렌지 + 반사띠(가로 1줄 + 세로 1줄)."""
    t = shade_torso(Spr.from_ascii(TORSO))
    v = t.recolor({'T': 'V', '7': 'v', 'u': 'N', 'U': 'n'})
    bb = v.bbox()
    cx = (bb[0] + bb[2]) // 2
    for y in range(bb[1], bb[3] + 1):
        for x in range(bb[0], bb[2] + 1):
            c = v.get(x, y)
            if y in (bb[1] + 6, bb[1] + 7) and c in ('V', 'N', 'n', 'v'):
                v.set(x, y, 'R' if c in ('V', 'v') else 'e')
            if x in (cx, cx + 1) and bb[1] + 1 <= y <= bb[1] + 12 and c in ('V', 'N', 'n', 'v'):
                v.set(x, y, 'R' if c in ('V', 'v') else 'e')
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
    return _limb_spr(pts, l.get('w', 5.0), main, hi, sh, 'o')


def draw_arm(p, key, front=True):
    a = p[key]
    sh = a.get('sh')
    if sh is None:
        ty = p['wy'] - 11 + p['torso_dy']
        # aF = 무기 든 팔(오른쪽·정면), aB = 다른 팔(왼쪽)
        sh = (p['wx'] + 6 + p['lean'], ty + 4) if key == 'aF' else (p['wx'] - 6 + p['lean'], ty + 4)
    el = a['el']; hand = a['hand']
    if key == 'aB':
        main, hi, sh2 = 'S', 'L', 's'
    else:
        main, hi, sh2 = 'S', 'L', 's'
    return _limb_spr([sh, el, hand], a.get('hw', 3.6), main, hi, sh2, 'o', hand=hand, hand_r=a.get('hr', 2.4))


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
        # 살갗·머리카락·가죽(장화·수염)에 닿은 외곽선은 따뜻한 'o' 그대로 둔다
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
    """프레임 하나의 레이어 묶음 반환."""
    L = {}
    base = Spr()
    ty = p['wy'] - 11 + p['torso_dy']
    # 다리 + 단화 (뒤 → 앞)
    base.paste(draw_leg(p, 'lB', back=True))
    base.paste(boot_at(p['lB']['foot']))
    base.paste(draw_leg(p, 'lF'))
    base.paste(boot_at(p['lF']['foot']))
    # 반바지 — 바깥쪽 두 열에 밝은 옆줄(운동복 반바지)
    shorts = place_center(Spr.from_ascii(SHORTS), p['wx'], p['wy'])
    sb = shorts.bbox()
    for (x, y), c in list(shorts.px.items()):
        if c in 'Aa' and x in (sb[0] + 3, sb[2] - 3):
            shorts.set(x, y, 'P')
    base.paste(shorts)
    # 몸통
    torso = place_center(shade_torso(Spr.from_ascii(TORSO)), p['wx'], ty)
    base.paste(torso_rows_shift(torso, p['lean']))
    # 왼팔(가까운 쪽 팔) — 몸통 위 · 머리 뒤
    armB = draw_arm(p, 'aB', front=False)
    base.paste(armB)
    # 머리
    head = PH.build(p['expr'])
    base.paste(head, p['hx'], p['hy'])
    # 앞팔
    armF = draw_arm(p, 'aF', front=True)
    if p['arm_layer'] == 'front':
        base.paste(armF)
    L['base'] = selout(base)
    L['_armF'] = armF
    L['_head'] = head
    L['_ty'] = ty
    # ---- 보호구 오버레이 ----
    # 안전모
    L['ahead'] = make_helmet().shift(p['hx'], p['hy'])
    # 조끼
    vest = place_center(make_vest(), p['wx'], ty)
    L['abody'] = torso_rows_shift(vest, p['lean'])
    # 청바지 (반바지 recolored + 다리 denim)
    legs = Spr()
    legs.paste(draw_leg(p, 'lB', body='jeans'))
    legs.paste(draw_leg(p, 'lF', body='jeans'))
    legs.paste(place_center(Spr.from_ascii(SHORTS).recolor({'A': 'C', 'a': 'Q', 'P': 'c', 'p': 'Q'}), p['wx'], p['wy']))
    L['alegs'] = selout(legs)
    # 운동화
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
            # 손가락(그립)을 무기 위에 다시 — 손 중심 반경만큼 base 픽셀 복사
            grip = Spr()
            r = p['aF'].get('hr', 2.4) + 1.2
            for (x, y), c in base.px.items():
                if (x - hand[0]) ** 2 + (y - hand[1]) ** 2 <= r * r and c in 'SLst':
                    grip.set(x, y, c)
            L['grip'] = grip
    # 최종 프레임 좌표로 이동
    for k in list(L.keys()):
        v = L[k]
        if isinstance(v, Spr):
            L[k] = v.shift(SHIFT_X, SHIFT_Y)
        elif k == '_hand':
            L[k] = (v[0] + SHIFT_X, v[1] + SHIFT_Y)
    return L


def compose_view(L, armor=None, weapon=True):
    """미리보기용 합성 (게임과 같은 순서)."""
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
    # 앞팔이 머리 뒤에 와야 하는 포즈
    return out
