# -*- coding: utf-8 -*-
"""라운드 17/19/20 NPC 6인 — 플레이어와 같은 3/4 SD 손그림 규격(68×64 · 기준점 34,61).

라운드 20 리파인: 어색했던 곳을 자연스럽게 정리 —
  · 알데릭  1px 얇은 둥근 안경(눈이 안 가리게) · 장부를 얼굴 옆이 아닌 몸 옆 낮게
  · 브론    굵은 눈썹·어수선한 턱수염 정리(입이 보이게) · 망치를 손에 쥔 자연스러운 자세(머리 크기·각도 정리)
  · 마커스  턱수염을 턱선에 붙게, 검을 세워 든 자연스러운 자세 · 망토 어깨선 정리
  · 실비아  땋은머리를 가늘게 꼰 땋기로 · 원피스 A라인 · 팔/소매 정리
  · 경호원  모자를 머리 돔에 맞춘 깔끔한 반구+챙으로 · 제복 어깨선
  · 스누즈  얇아진 감은 눈 · 후드 곡선 정리
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from r17lib import Spr
import player_head as PH
import player_rig as R
from npc_pal import NPC_PAL

AX, GY, FOOTY = 34, 61, 57


def blob(spr, cx, cy, rx, ry, c, hi=None, shade=None):
    for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
        for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
            dx = (x - cx) / max(1e-6, rx); dy = (y - cy) / max(1e-6, ry)
            if dx * dx + dy * dy <= 1.0:
                col = c
                if hi and dy < -0.4 and dx < 0.35: col = hi
                if shade and dy > 0.45: col = shade
                spr.set(x, y, col)
    return spr


def outline_spr(spr, c='O'):
    add = {}
    for (x, y) in list(spr.px.keys()):
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (x + dx, y + dy)
            if q not in spr.px:
                add[q] = c
    for k, v in add.items():
        spr.set(k[0], k[1], v)
    return spr


def tool_blade(length, ang, hx, hy, kind='sword'):
    """손(hx,hy)에서 ang 방향 — sword: 자루(-u)·가드·칼날(+u) / spear: 자루+창끝 / staff: 자루만."""
    s = Spr()
    ca, sa = math.cos(ang), math.sin(ang)
    pts = [hx + ca * u for u in (-6, length + 3)] + [hy + sa * u for u in (-6, length + 3)]
    x0, x1 = int(min(pts[:2]) - 7), int(max(pts[:2]) + 7)
    y0, y1 = int(min(pts[2:]) - 7), int(max(pts[2:]) + 7)
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            dx, dy = x - hx, y - hy
            u = dx * ca + dy * sa
            v = -dx * sa + dy * ca
            if u < -5 or u > length + 1.5:
                continue
            if kind == 'sword':
                if u < 0:
                    if abs(v) <= 1.5: s.set(x, y, 'x' if v > 0.3 else 'k')
                elif u <= 2.2:
                    if abs(v) <= 6.2: s.set(x, y, 'R' if v < -1.5 else ('e' if abs(v) <= 4.5 else 'e'))
                else:
                    t = (u - 2.2) / max(1.0, (length - 2.2))
                    hw = 2.35 * (1.0 - max(0.0, t - 0.8) * 4.4 * t) - (0.0 if t < 0.82 else (t - 0.82) * 8)
                    hw = max(0.4, min(2.35, hw))
                    if abs(v) <= hw:
                        c = 'V' if v < -0.5 else ('N' if v > hw * 0.45 else 'T')
                        s.set(x, y, c)
            elif kind == 'spear':
                if abs(v) <= 1.4 and -5 <= u <= length - 9: s.set(x, y, 'a' if v > 0.3 else 'J')
                if length - 9 <= u <= length:
                    t = (u - (length - 9)) / 9.0
                    hw = (1 - t * 0.9) * 3.8 + 0.3
                    if abs(v) <= hw: s.set(x, y, 'V' if v < 0 else 'N')
                    if abs(v) <= hw * 0.45: s.set(x, y, 'T')
            elif kind == 'staff':
                if abs(v) <= 1.5 and -5 <= u <= length: s.set(x, y, 'a' if v > 0.3 else 'J')
    add = {}
    for (x, y) in list(s.px.keys()):
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (x + dx, y + dy)
            if q not in s.px: add[q] = 'O'
    for k, v in add.items(): s.set(k[0], k[1], v)
    return s


def npc_head(bangs, dome_args, brows=True, brow_y=13, eye_near=None, eye_far=None, mouth='smile', tight_brows=False, blink=False):
    """NPC 머리 — 플레이어와 같은 라운드 20 머리 생성기(매끄러운 타원 실루엣·흘러내리는 앞머리·생기 있는 눈)를 공유."""
    cx, cy, rx, ry = dome_args[:4]
    return PH.build_head(dome=(cx, cy, rx, ry), bangs=bangs, brows=brows, brow_y=brow_y,
                         eye_near=eye_near, eye_far=eye_far, mouth=mouth, tight_brows=tight_brows, blink=blink)


# ================================================================ 바닥 접지 그림자 (전 NPC 공통)
def ground_shadow(fr, cx=34, y=61, hw=13):
    for k, (w, c) in enumerate(((hw, 'X'), (hw - 4, 'x'))):
        for x in range(cx - w, cx + w + 1):
            cur = fr.get(x, y + k)
            if cur in ('.',):
                fr.set(x, y + k, c)


# ================================================================ 1) 마커스 (촌장 · 판금 기사 · 세워 든 검)
MARCUS_BANGS = {4: 15, 5: 14, 6: 13, 7: 12, 8: 11, 9: 11, 10: 11, 11: 10, 12: 10, 13: 11, 14: 12, 15: 13, 16: 13,
                17: 12, 18: 11, 19: 10, 20: 10, 21: 10, 22: 11, 23: 11, 24: 12, 25: 12, 26: 12, 27: 13}


def build_marcus(blink=False):
    fr = Spr()
    # ---- 망토 (뒤): 어깨에서 바닥까지 자연스럽게 퍼지고 밑단은 둥글게 ----
    cape = Spr()
    for y in range(38, 60):
        t = max(0.0, min(1.0, (y - 38) / 20.0))
        hw = 7.0 + t * 8.0
        cx = 32.5 - t * 0.8
        if y >= 56:                       # 밑단 — 둥글게 마감
            hw -= (y - 55) * 2.2
        x0 = int(round(cx - hw)); x1 = int(round(cx + hw))
        for x in range(x0, x1 + 1):
            c = 'A'
            if x <= x0 + 1: c = 'a'
            elif x >= x1 - 2: c = 'p'
            elif x == int(round(cx - 2.5)) and 42 <= y <= 56: c = 'p'   # 세로 주름
            elif x == int(round(cx + 3.5)) and 44 <= y <= 55: c = 'p'
            if y >= 57: c = 'a'
            cape.set(x, y, c)
    outline_spr(cape, 'O')
    fr.paste(cape)
    # ---- 다리(판금) · 장화 ----
    fr.paste(R._limb_spr([(38, 51), (38, 56)], 4.8, 'T', 'V', 'u', 'o'))
    fr.paste(R._limb_spr([(30, 51), (30, 56)], 4.8, 'T', 'V', 'u', 'o'))
    fr.paste(R.boot_at((38, FOOTY))); fr.paste(R.boot_at((30, FOOTY)))
    # ---- 몸통 판금 (가슴 금장 띠 + 벨트 + 사슬 자락) ----
    t = R.place_center(R.shade_torso(Spr.from_ascii(R.TORSO)), AX, 36)
    for (x, y), c in list(t.px.items()):
        if 39 <= y <= 40 and c in 'T7': t.set(x, y, 'V')      # 가슴 상단 하이라이트
        if 44 <= y <= 45 and c in 'Tu7': t.set(x, y, 'N')     # 벨트
        if y == 46 and c in 'T7': t.set(x, y, 'u')
        if 41 <= y <= 43 and c == 'T' and (x - 34) % 4 == 1: t.set(x, y, 'V')
    fr.paste(t)
    # ---- 왼팔(판금) + 왼쪽 어깨 견갑 ----
    fr.paste(R._limb_spr([(28, 41), (26, 45)], 3.8, 'T', 'V', 'u', 'o', hand=(26, 48), hand_r=2.4))
    p1 = Spr(); blob(p1, 26.5, 40.5, 4.3, 3.6, 'T', hi='V', shade='u'); outline_spr(p1, 'o'); fr.paste(p1)
    # ---- 머리 + 턱선에 붙는 짧은 수염 ----
    head = npc_head(MARCUS_BANGS, (15.4, 11.6, 13.4, 11.0, 9), blink=blink)
    for y in range(23, 27):
        hw = {23: (9, 24), 24: (8, 25), 25: (9, 24), 26: (11, 21)}.get(y)
        if not hw:
            continue
        for x in range(hw[0], hw[1] + 1):
            if y == 23 and 13 <= x <= 21:
                continue                       # 입술 위는 비워 미소가 보이게
            cur = head.get(x, y)
            if cur in '.SLslmM':
                head.set(x, y, 'd' if (y >= 26 or x in (hw[0], hw[1])) else 'H')
    for x in (13, 14, 20, 21):                # 짧은 콧수염
        if head.get(x, 21) in 'SLs':
            head.set(x, 21, 'd')
    fr.paste(head, 18, 13)
    # ---- 오른팔 + 세워 든 검 ----
    fr.paste(R._limb_spr([(41, 41), (45, 43)], 3.8, 'T', 'V', 'u', 'o', hand=(47, 44), hand_r=2.4))
    sword = Spr()
    # 자루·폼멜 (손 아래)
    for y in range(41, 50):
        for x in range(46, 49):
            sword.set(x, y, 'k' if x <= 47 else 'x')
    for (dx, dy, c) in [(-1, 0, 'R'), (0, -1, 'R'), (1, -1, 'e'), (0, 0, 'R'), (-1, 1, 'e'), (0, 1, 'R'), (1, 1, 'e'), (2, 0, 'R'), (1, 0, 'R')]:
        sword.set(47 + dx, 50 + dy, c)
    # 가드 (가로 금빛 막대)
    for x in range(42, 53):
        sword.set(x, 39, 'R' if x < 49 else 'e')
        sword.set(x, 40, 'e' if x < 49 else 'R')
    # 칼날 (세로로 뻗은 양날 검: 왼쪽 하이라이트 V · 가운데 흰 T · 오른쪽 그늘 N)
    for y in range(15, 39):
        t2 = (y - 15) / 23.0
        hw = 2 if y <= 33 else max(0, 2 - int((y - 33) * 1.1))
        if y <= 17:
            hw = 1 if y <= 15 else 2
        for x in range(47 - hw, 47 + hw + 1):
            if hw == 0:
                c = 'T'
            elif x < 47:
                c = 'V'
            elif x == 47:
                c = 'T'
            else:
                c = 'N'
            sword.set(x, y, c)
    outline_spr(sword, 'O')
    # 칼날 끝 하이라이트 점
    sword.set(46, 17, 'W') if 'W' in NPC_PAL['weapon'] else sword.set(46, 17, 'V')
    fr.paste(sword)
    # 손(그립)을 자루 위에 다시 — 쥔 모습
    blob(fr, 47, 44, 2.5, 2.4, 'S', hi='L', shade='s')
    ground_shadow(fr, 34, 61, 12)
    return fr


# ================================================================ 2) 브론 (대장장이 · 망치)
BRON_TORSO = """
..........oSSSSo..........
.........oSSSSSSo.........
.....oSSSTTTSSSTTSSo......
....oSSSTTTTSSSTTTTSo.....
....oSTTTTTTVVVTTTTTSo....
...oTTTTTTTTVVVTTTTTTo....
...oTTTTTTTTVVVTTTTTTo....
..oTTTTTTTTTVVVTTTTTTTo...
..oTTTTTTTTTVVVTTTTTTTo...
..oTTTTTTTTTVVVTTTTTTTo...
..oTTTTTTTTTVVVTTTTTTTo...
..oTTTTTTTTTVVVTTTTTTTo...
..oTTTTTTTTTVVVTTTTTTTo...
..oTTTTTTTTTVVVTTTTTTTo...
..oTTTTTTTTVVVVVTTTTTTo...
"""

BRON_BANGS = {4: 15, 5: 14, 6: 13, 7: 12, 8: 11, 9: 11, 10: 11, 11: 10, 12: 10, 13: 10, 14: 11, 15: 12, 16: 12,
              17: 11, 18: 11, 19: 10, 20: 10, 21: 10, 22: 11, 23: 12, 24: 12, 25: 11, 26: 11, 27: 12}


def build_bron(blink=False):
    fr = Spr()
    # ---- 다리(작업 바지)·큰 장화 ----
    fr.paste(R._limb_spr([(39, 52), (39, 56)], 5.0, 'a', 'A', 'p', 'o'))
    fr.paste(R._limb_spr([(29, 52), (29, 56)], 5.0, 'a', 'A', 'p', 'o'))
    fr.paste(R.boot_at((39, FOOTY)).recolor({'K': 'x', 'k': 'K', 'x': 'D', 'X': 'X'}))
    fr.paste(R.boot_at((29, FOOTY)).recolor({'K': 'x', 'k': 'K', 'x': 'D', 'X': 'X'}))
    # ---- 몸통 (올리브 셔츠 + 가죽 앞치마) : 오른쪽 그늘 정리 ----
    tor = Spr.from_ascii(BRON_TORSO)
    bb = tor.bbox()
    for y in range(bb[1], bb[3] + 1):
        row = [x for x in range(bb[0], bb[2] + 1) if tor.get(x, y) != '.']
        if not row:
            continue
        for x in row:
            if tor.get(x, y) == 'T':
                if x >= row[-1] - 1: tor.set(x, y, 'u')
                elif x <= row[0]: tor.set(x, y, '7')
        if y >= bb[3] - 0:
            for x in row:
                if tor.get(x, y) in 'Tu7': tor.set(x, y, 'u')
    t = R.place_center(tor, AX, 36)
    fr.paste(t)
    # ---- 왼팔 (두툼한 민소매) ----
    fr.paste(R._limb_spr([(27, 42), (25, 46)], 4.4, 'S', 'L', 's', 'o', hand=(25, 48), hand_r=2.6))
    # ---- 머리 + 단정한 턱수염 ----
    head = npc_head(BRON_BANGS, (15.4, 11.4, 13.6, 10.8, 9), mouth='grin', blink=blink)
    beard = Spr()
    for y in range(19, 33):
        for x in range(4, 30):
            inside = ((x - 16.6) / 8.6) ** 2 + ((y - 22.6) / 10.4) ** 2 <= 1.0
            if not inside:
                continue
            # 입·볼 앞쪽(입이 보일 창) 비우기
            if 20 <= y <= 23 and 13 <= x <= 20:
                continue
            if y == 19 and 12 <= x <= 21:
                continue
            c = 'H'
            if y >= 29 or x <= 7 or x >= 26:
                c = 'd'
            elif (x + y) % 5 == 0 and y >= 24:
                c = 'J'
            beard.set(x, y, c)
    # 수염 가장자리 다듬기 — 바깥 테두리는 어두운 d
    for (x, y), c in list(beard.px.items()):
        if c == 'H' and any((x + dx, y + dy) not in beard.px for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
            beard.px[(x, y)] = 'd'
    for (x, y), c in beard.px.items():
        head.set(x, y, c)
    # 콧수염 — 입 위 짧게
    for x in (12, 13, 20, 21):
        if head.get(x, 20) in 'SLs':
            head.set(x, 20, 'd')
    head.set(16, 22, 'M'); head.set(17, 22, 'm'); head.set(18, 22, 'm'); head.set(19, 22, 'M')
    fr.paste(head, 18, 13)
    # ---- 오른팔 + 손에 쥔 망치 (머리는 손 위 오른쪽, 자루는 손을 관통해 겨드랑이 쪽으로) ----
    hx, hy = 45, 44
    ang = -1.18; ln = 13
    tx, ty = hx + math.cos(ang) * ln, hy + math.sin(ang) * ln
    # 자루 (손 아래 꼬리 → 머리 너머까지)
    fr.paste(R._limb_spr([(hx - math.cos(ang) * 5, hy - math.sin(ang) * 5), (tx, ty)], 2.6, 'J', 'G', 'd', 'O'))
    # 망치 머리 (14×9 둥근 강철 블록 + 가운데 띠)
    hh = Spr()
    ccx, ccy = int(round(tx)), int(round(ty))
    for y in range(ccy - 5, ccy + 6):
        for x in range(ccx - 8, ccx + 9):
            dx = abs(x - ccx); dy = abs(y - ccy)
            if dx > 7 or dy > 4 or (dx >= 7 and dy >= 4):
                continue
            c = 'C'
            if y <= ccy - 3: c = 'c'
            if y >= ccy + 3: c = 'Q'
            if x >= ccx + 5: c = 'Q' if y > ccy - 3 else 'C'
            if abs(x - ccx) <= 1:
                c = 'Q' if x <= ccx else 'Q'
            if x == ccx - 6 and y == ccy - 2: c = 'c'
            hh.set(x, y, c)
    # 가운데 결 띠
    for y in range(ccy - 4, ccy + 5):
        hh.set(ccx - 1, y, 'Q'); hh.set(ccx, y, 'C'); hh.set(ccx + 1, y, 'Q')
    outline_spr(hh, 'O')
    fr.paste(hh)
    # 오른팔 → 손 (자루 위에 쥔 손을 마지막에 그려 자루가 손 안으로 들어가게)
    fr.paste(R._limb_spr([(41, 42), (43, 43)], 4.0, 'S', 'L', 's', 'o'))
    blob(fr, hx, hy, 2.9, 2.8, 'S', hi='L', shade='s')
    ground_shadow(fr, 34, 61, 12)
    return fr


# ================================================================ 3) 알데릭 (전리품 상인 · 얇은 1px 안경 · 장부)
ALDERIC_BANGS = {4: 16, 5: 15, 6: 14, 7: 13, 8: 12, 9: 12, 10: 11, 11: 11, 12: 11, 13: 12, 14: 13, 15: 14, 16: 14,
                 17: 13, 18: 12, 19: 12, 20: 11, 21: 11, 22: 11, 23: 11, 24: 12, 25: 13, 26: 13, 27: 12}


def build_alderic(blink=False):
    fr = Spr()
    fr.paste(R._limb_spr([(39, 51), (39, 56)], 4.6, 'a', 'A', 'p', 'o'))
    fr.paste(R._limb_spr([(30, 51), (30, 56)], 4.6, 'a', 'A', 'p', 'o'))
    fr.paste(R.boot_at((39, FOOTY)).recolor({'K': 'x', 'k': 'K', 'x': 'D', 'X': 'X'}))
    fr.paste(R.boot_at((30, FOOTY)).recolor({'K': 'x', 'k': 'K', 'x': 'D', 'X': 'X'}))
    # 크림 셔츠 + 주황 조끼(가운데 트임)
    t = R.place_center(R.shade_torso(Spr.from_ascii(R.TORSO)), AX, 36)
    for (x, y), c in list(t.px.items()):
        if c in 'Tu7':
            lx = x - 34
            if 39 <= y <= 47 and not (-1 <= lx <= 1) and not (y <= 41 and abs(lx) < 4 - (y - 39)):
                t.set(x, y, 'V' if c in 'T7' else 'N')
        if 46 <= y <= 47 and c == 'V': t.set(x, y, 'n')
    fr.paste(t)
    fr.paste(R._limb_spr([(28, 41), (26, 45)], 3.6, 'T', 'L', 'u', 'o', hand=(26, 48), hand_r=2.2))
    # ---- 머리 + 얇은 1px 둥근 안경 (렌즈는 비워 눈이 그대로 보인다) ----
    head = npc_head(ALDERIC_BANGS, (15.4, 11.8, 13.4, 11.0, 9), blink=blink)
    rings = ((12.3, 17.7, 4.3, 3.8), (21.0, 17.7, 4.0, 3.6))
    for (gx, gy, grx, gry) in rings:
        for y in range(int(gy - gry) - 1, int(gy + gry) + 2):
            for x in range(int(gx - grx) - 1, int(gx + grx) + 2):
                cur = head.get(x, y)
                if cur not in 'SLs':
                    continue
                rd = math.hypot((x - gx) / grx, (y - gy) / gry)
                if 0.90 <= rd <= 1.07:            # 정확히 1px 두께의 얇은 테
                    head.set(x, y, 'r')
    for x in (16, 17, 18):                        # 코다리 (1px)
        if head.get(x, 17) in 'SLs': head.set(x, 17, 'r')
    for (tx2, ty2) in ((25, 17), (26, 16), (27, 16)):   # 오른쪽 다리 — 귀 쪽으로
        if head.get(tx2, ty2) in 'SLs': head.set(tx2, ty2, 'r')
    fr.paste(head, 18, 13)
    # ---- 오른팔: 장부를 몸 옆 낮게 받쳐 든다 ----
    fr.paste(R._limb_spr([(41, 42), (44, 45)], 3.6, 'T', 'L', 'u', 'o', hand=(45, 46), hand_r=2.3))
    book = Spr()
    bx0, by0, bw, bh = 45, 39, 9, 11
    for y in range(by0, by0 + bh):
        for x in range(bx0, bx0 + bw):
            if x in (bx0, bx0 + bw - 1) or y in (by0, by0 + bh - 1):
                c = 'O'                              # 표지 테두리
            elif x <= bx0 + 1:
                c = 'V' if y < by0 + bh - 2 else 'N'  # 책등(주황)
            elif y == by0 + bh - 1:
                c = 'e'
            else:
                c = 'R'                              # 페이지
                if y >= by0 + bh - 2: c = 'e'
            book.set(x, y, c)
    for yy in (by0 + 3, by0 + 5, by0 + 7):            # 글줄 3줄
        for xx in (bx0 + 3, bx0 + 4, bx0 + 5):
            book.set(xx, yy, 'N')
    outline_spr(book, 'O') if False else None
    fr.paste(book)
    blob(fr, 45, 46, 2.3, 2.1, 'S', hi='L', shade='s')   # 책등을 받친 손
    ground_shadow(fr, 34, 61, 12)
    return fr


# ================================================================ 4) 실비아 (물약 상인 · 가는 땋은머리 · 원피스)
SYLVIA_BANGS = dict(PH.FRINGE_P)


def build_sylvia(blink=False):
    fr = Spr()
    # 다리(짧은 맨다리) + 단화
    fr.paste(R._limb_spr([(39, 56), (39, 57)], 4.0, 'S', 'L', 's', 'o'))
    fr.paste(R._limb_spr([(30, 56), (30, 57)], 4.0, 'S', 'L', 's', 'o'))
    fr.paste(R.boot_at((39, FOOTY))); fr.paste(R.boot_at((30, FOOTY)))
    # 원피스 스커트(올리브 A라인) — 허리 43에서 밑단 57까지 자연스럽게 퍼지고 밑단은 둥글게
    dress = Spr()
    for y in range(43, 58):
        t = (y - 43) / 14.0
        hw = 7.6 + t * 4.6
        if y >= 56:
            hw -= (y - 55) * 1.6
        for x in range(int(round(34 - hw)), int(round(34 + hw)) + 1):
            c = 'V'
            if x <= 34 - hw + 1: c = 'N'
            elif x >= 34 + hw - 1: c = 'n'
            elif x in (30, 38) and y >= 47: c = 'N'        # 세로 주름 두 줄
            elif y == 44 and abs(x - 34) < 3: c = 'N'
            if y >= 57: c = 'n'
            dress.set(x, y, c)
    outline_spr(dress, 'o')
    fr.paste(dress)
    # 상의: 크림 블라우스 + 앞치마 상단(가슴)
    t = R.place_center(R.shade_torso(Spr.from_ascii(R.TORSO)), AX, 36)
    for (x, y), c in list(t.px.items()):
        if c in 'Tu7' and 42 <= y <= 47 and abs(x - 34) <= 4:
            t.set(x, y, 'V' if c in 'T7' else 'N')
        if 43 <= y <= 44 and c in 'T7' and abs(x - 34) == 4:
            t.set(x, y, 'V')
    fr.paste(t)
    # 왼팔 (퍼프 소매 크림 + 손)
    fr.paste(R._limb_spr([(28, 41), (26, 45)], 3.6, 'T', 'L', 'u', 'o', hand=(26, 48), hand_r=2.2))
    # 머리
    head = npc_head(SYLVIA_BANGS, (15.4, 12.0, 13.8, 11.6, 9), blink=blink)
    # 나뭇잎 핀 (왼쪽 위 머리)
    for (x, y, c) in [(6, 11, 'R'), (7, 11, 'R'), (8, 10, 'R'), (7, 12, 'e'), (8, 11, 'R'), (9, 10, 'e'), (6, 10, 'e')]:
        head.set(x, y, c)
    fr.paste(head, 18, 13)
    # 옆 땋은머리 — 가늘게 꼰 땋기 9마디, 끝으로 갈수록 가늘어지며 어깨 앞으로 흘러내린다
    braid = Spr()
    for i in range(9):
        ccx = 21.6 + (0.95 if i % 2 else -0.95) - i * 0.16
        ccy = 32.2 + i * 2.45
        rx = 2.35 - i * 0.12
        ry = 1.55 - i * 0.04
        blob(braid, ccx, ccy, rx, ry, 'H', hi='J', shade='d')
    outline_spr(braid, 'O')
    fr.paste(braid)
    ex = int(round(21.6 - 8 * 0.16))
    # 땋기 묶음 (초록 리본)
    for dx, c in ((-1, 'R'), (0, 'e'), (1, 'R')):
        fr.set(ex + dx, 54, c)
    fr.set(ex, 55, 'e')
    # 오른팔 + 파란 물약병
    fr.paste(R._limb_spr([(41, 42), (44, 44)], 3.6, 'T', 'L', 'u', 'o', hand=(45, 44), hand_r=2.3))
    bot = Spr()
    cx3, cy3 = 48, 37
    blob(bot, cx3, cy3 + 4, 3.2, 3.4, '5', hi='f', shade='c')      # 유리병 몸통
    blob(bot, cx3, cy3 + 5, 2.4, 2.2, '6', hi='l', shade='Q')     # 파란 물약
    bot.rect(cx3 - 1, cy3 - 1, 3, 3, '5')                          # 목
    bot.rect(cx3 - 1, cy3 - 2, 3, 1, 'e')                          # 마개
    outline_spr(bot, 'O')
    fr.paste(bot)
    fr.set(cx3 - 2, cy3 + 2, 'f'); fr.set(cx3 + 5, cy3 - 4, 'f'); fr.set(cx3 + 6, cy3 - 5, 'f')
    ground_shadow(fr, 34, 61, 12)
    return fr


# ================================================================ 5) 스누즈 (포탈지기 · 앉음/섬)
SNOOZE_HOOD = """
............OOOOOOOOOO..........
..........OOJJJJJJJJJJOO........
.........OJJhhhHHHHhhJJJO.......
........OJhhHHHHHHHHHHhhJO......
.......OJhHHHHHHHHHHHHHHhJO.....
......OJhHHHHHHHHHHHHHHHHhJO....
.....OJhHHHHHHHHHHHHHHHHHHhJO...
.....OJHdHHHHHHHHHHHHHHHHdHJO...
....OJHHddHHHHHHHHHHHHHHddHJO...
....OJHdHHdHHHHHHHHHHHHdHHdJO...
...OJHHdHHddHHHHHHHHHHddHHdHJO..
...OJHHdHHHddHHHHHHHHddHHHdHJO..
...OJHdHHHHHddHHHHHHddHHHHHdJO..
...OJHdHHHHHHddHHHHddHHHHHHdJO..
...OJHdHHHHHHHddHHddHHHHHHHdJO..
...OJHHdHHHHHHHddddHHHHHHHdHJO..
...OJHHdHHHHHHHddddHHHHHHHdHJO..
"""


def build_snooze(stand=False, blink=False):
    fr = Spr()
    LIFT = 6 if not stand else 0        # 앉으면 전체가 6px 내려앉는다
    # 로브 몸통 (목부터 바닥까지 퍼지는 남색 로브 — 어깨선을 둥글게)
    robe = Spr()
    top_y = 36 + (LIFT if not stand else 0)
    baseY = GY
    wtop = 9.2 if stand else 11.0
    wbot = 13.0 if stand else 16.0
    for y in range(top_y, baseY + 1):
        t = (y - top_y) / max(1.0, (baseY - top_y))
        # 어깨는 첫 5행 동안 둥글게 퍼진다
        shoulder = 1.0 - (1.0 - min(1.0, (y - top_y) / 5.0)) ** 2
        hw = wtop * (0.72 + 0.28 * shoulder) + (wbot - wtop) * t
        for x in range(int(round(34 - hw)), int(round(34 + hw)) + 1):
            c = 'T'
            if x <= 34 - hw + 1: c = 'u'
            elif x >= 34 + hw - 2: c = 'U'
            elif y >= baseY - 1: c = 'V' if abs(x - 34) <= 3 else 'N'
            elif abs(x - 34) == 0 and y > top_y + 5: c = 'u'
            robe.set(x, y, c)
    outline_spr(robe, 'O')
    fr.paste(robe)
    # 팔 (로브 소매) — 오른팔은 지팡이를 잡음
    hy = 44 if stand else 46
    fr.paste(R._limb_spr([(41, top_y + 5), (44, hy - 1)], 4.4, 'T', 'V', 'u', 'O', hand=(46, hy), hand_r=2.4))
    # 지팡이
    staff = tool_blade(46 if stand else 44, -1.57, 46, hy, kind='staff')
    fr.paste(staff)
    # 수정 (하늘빛 다이아몬드 결정)
    cx4, cy4 = 46, hy - (46 if stand else 44) - 4
    for y in range(cy4 - 7, cy4 + 8):
        for x in range(cx4 - 6, cx4 + 7):
            dx = abs(x - cx4); dy = y - cy4
            if dx + abs(dy) * 0.85 <= 5.2:
                c = '8' if dx <= 1 and dy < 1 else ('c' if dx < 3 else 'C')
                if dy > 2: c = '9'
                if dx == 0 and dy < -1: c = 'f'
                fr.set(x, y, c)
    # 머리: 얼굴을 먼저 그리고 후드를 위에
    hy0 = 13 + (LIFT if not stand else 0)
    face = npc_head({x: 9 for x in range(1, 31)}, (15.4, 12.0, 12.0, 10.0, 9), brows=True, brow_y=12,
                    eye_near=PH.EYE_NEAR_BLINK, eye_far=PH.EYE_FAR_BLINK, blink=False)   # 살짝 졸린 눈(가느다란 선)
    hood = Spr.from_ascii(SNOOZE_HOOD)
    for (x, y), c in hood.px.items():
        if y > 9 and 6 <= x <= 27 and face.get(x, y) != '.':
            continue                      # 얼굴 영역은 후드로 덮지 않는다
        face.set(x, y, c)
    fr.paste(face, 18, hy0)
    # 긴 솜사탕 수염 — 턱에서 로브 가슴까지 흘러내린다 (흰 회색 3~4단)
    beard = Spr()
    top = hy0 + 22
    for i in range(15):
        y = top + i
        t = i / 14.0
        hw = 7.0 - t * 5.0 - (i % 2) * 0.35
        for x in range(int(round(34 - hw)), int(round(34 + hw)) + 1):
            c = '5'
            if x < 34 - hw + 2: c = 'l'
            elif x > 34 + hw - 2: c = '6'
            if y >= top + 13: c = '6'
            beard.set(x, y, c)
    outline_spr(beard, 'l')
    fr.paste(beard)
    ground_shadow(fr, 34, 61 if stand else 62, 12 if stand else 15)
    return fr


# ================================================================ 6) 경호원 (보스방 · 강철빛 제복 + 창)
GUARD_BANGS = {4: 15, 5: 14, 6: 13, 7: 12, 8: 12, 9: 11, 10: 11, 11: 11, 12: 11, 13: 11, 14: 12, 15: 13, 16: 13,
               17: 12, 18: 11, 19: 11, 20: 11, 21: 12, 22: 13, 23: 12, 24: 11, 25: 11, 26: 12, 27: 13}


def build_guard(blink=False):
    fr = Spr()
    # 다리(제복 바지) + 장화
    fr.paste(R._limb_spr([(39, 51), (39, 56)], 4.8, 'u', 'T', 'U', 'o'))
    fr.paste(R._limb_spr([(30, 51), (30, 56)], 4.8, 'u', 'T', 'U', 'o'))
    fr.paste(R.boot_at((39, FOOTY)).recolor({'K': 'x', 'k': 'K', 'x': 'D', 'X': 'X'}))
    fr.paste(R.boot_at((30, FOOTY)).recolor({'K': 'x', 'k': 'K', 'x': 'D', 'X': 'X'}))
    # 제복 상의 — 가슴 단추 줄 · 벨트 · 어깨 견장
    t = R.place_center(R.shade_torso(Spr.from_ascii(R.TORSO)), AX, 36)
    for (x, y), c in list(t.px.items()):
        if 39 <= y <= 40 and c in 'T7': t.set(x, y, 'V')
        if 45 <= y <= 46 and c in 'Tu7': t.set(x, y, 'N')
        if 41 <= y <= 44 and c == 'T' and (x - 34) == 0: t.set(x, y, 'V')
        if 42 <= y <= 44 and c == 'T' and abs(x - 34) == 6: t.set(x, y, '7')
    fr.paste(t)
    fr.paste(R._limb_spr([(28, 41), (26, 45)], 3.8, 'T', 'V', 'u', 'o', hand=(26, 48), hand_r=2.3))
    p1 = Spr(); blob(p1, 26.5, 40.5, 4.2, 3.4, 'T', hi='V', shade='u'); outline_spr(p1, 'o'); fr.paste(p1)
    head = npc_head(GUARD_BANGS, (15.4, 11.8, 13.2, 10.8, 9), mouth='smile', blink=blink)
    # 강철 모자 — 머리 돔에 꼭 맞춘 반구 + 짧은 챙 (왼쪽 위 하이라이트·오른쪽 그늘·챙 밑 그늘)
    cap = Spr()
    ccx, ccy, crx, cry = 15.4, 9.6, 12.9, 8.2
    for y in range(1, 12):
        for x in range(1, 31):
            r2 = ((x - ccx) / crx) ** 2 + ((y - ccy) / cry) ** 2
            if r2 > 1.0 and not (y >= 9):
                continue
            if y >= 10:
                continue
            rd = math.sqrt(r2)
            c = 'T'
            if x > ccx + 4.5: c = 'u'
            if x > ccx + 9.5: c = 'N'
            if 1.5 <= y <= 5 and x <= ccx - 1 and 0.36 <= rd <= 0.80: c = 'V'
            if y >= 8: c = 'u' if x > ccx else 'T'
            cap.set(x, y, c)
    # 챙 윗면 (한 줄, 오른쪽으로 살짝 길게) · 밑면 그늘
    for x in range(2, 30):
        cap.set(x, 10, 'V' if x < 18 else ('N' if x < 27 else 'n'))
    for x in range(1, 32):
        cap.set(x, 11, 'N' if x < 23 else 'n')
    for x in range(22, 33):
        cap.set(x, 12, 'n')
    outline_spr(cap, 'O')
    for (x, y), c in cap.px.items():
        head.set(x, y, c)
    fr.paste(head, 18, 13)
    # 오른팔 + 창
    fr.paste(R._limb_spr([(41, 41), (44, 43)], 3.8, 'T', 'V', 'u', 'o', hand=(45, 44), hand_r=2.3))
    fr.paste(tool_blade(43, -1.45, 45, 44, kind='spear'))
    ground_shadow(fr, 34, 61, 12)
    return fr


_SB = R.SHIFT_X, R.SHIFT_Y


def _fin(spr):
    """공통 마무리 — 셀렉티브 아웃라인(옷 경계 'o' → 옷빛 외곽선) + 프레임 시프트."""
    R.selout(spr)
    return spr.shift(*_SB)


BUILDERS = {
    'weapon': lambda stand, f: _fin(build_marcus(blink=bool(f))),
    'smith': lambda stand, f: _fin(build_bron(blink=bool(f))),
    'loot': lambda stand, f: _fin(build_alderic(blink=bool(f))),
    'potion': lambda stand, f: _fin(build_sylvia(blink=bool(f))),
    'snooze': lambda stand, f: _fin(build_snooze(stand, blink=bool(f))),
    'guard': lambda stand, f: _fin(build_guard(blink=bool(f))),
}


if __name__ == '__main__':
    from r17lib import compose_sheet
    items, labels, pals = [], [], []
    for k, b in BUILDERS.items():
        for stand in ([True] if k != 'snooze' else [True, False]):
            items.append(b(stand, 0)); labels.append(k + ('_stand' if stand else '_sit')); pals.append(k)
    from PIL import Image
    ims = [it.to_image(NPC_PAL[p], 7) for it, p in zip(items, pals)]
    cw = max(i.width for i in ims); ch = max(i.height for i in ims)
    cols = 4; rows = (len(ims) + cols - 1) // cols
    from PIL import ImageDraw, ImageFont
    from r17lib import FONT_PATH
    font = ImageFont.truetype(FONT_PATH, 16) if FONT_PATH else None
    sheet = Image.new('RGBA', (cols * (cw + 8) + 8, rows * (ch + 28) + 8), (206, 226, 198, 255))
    d = ImageDraw.Draw(sheet)
    for i, im in enumerate(ims):
        r, c = divmod(i, cols)
        x = 8 + c * (cw + 8); y = 8 + r * (ch + 28)
        d.text((x, y), labels[i], fill=(20, 30, 20, 255), font=font)
        sheet.alpha_composite(im, (x + (cw - im.width) // 2, y + 22 + (ch - im.height)))
    sheet.convert('RGB').save(os.path.join(os.path.dirname(__file__), '_npcs_v1.png'))
